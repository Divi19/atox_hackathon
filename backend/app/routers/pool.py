"""Logistics AI (PRD 9.3): the doer. Form → pool → container arrangement → scheduling agent."""
from __future__ import annotations

from datetime import date
from typing import Any, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app import repo
from app.ai import prompts
from app.ai.client import dumps, generate
from app.ai.schemas import ScheduleRecommendation
from app.config import get_settings
from app.services import email, pooling
from app.services.pooling import Member, SailingIn

router = APIRouter(prefix="/api/pool", tags=["pool"])

PORT_FROM = "Port Klang"
PORTS = {"ID": "Jakarta (Tanjung Priok)", "SG": "Singapore"}
REASON_TEXT = {
    "not_ready": "Not ready by the cutoff",
    "cert_expires_before_arrival": "Halal certificate expires before arrival",
    "short_shelf_life": "Less than 60 days of shelf life left at arrival",
    "misses_importer_deadline": "Arrives after the importer's deadline",
    "overflow": "Container full",
}
COST_NOTE = ("INDICATIVE (the Singapore pool uses the same demo rates): 20ft Port Klang→Jakarta USD 475 freight (midpoint of 350–600) + USD 200 local charges; "
             "LCL estimate = pallets × 1.8 m³ × USD 47.5/m³. Forwarder estimates 2026, not quotes.")


class JoinBody(BaseModel):
    case_id: str
    pallets: int = Field(ge=1, le=10)
    pickup_state: str
    pickup_address: str = ""
    ready_date: date
    storage: Literal["ambient", "chilled", "frozen"]
    gross_weight_kg: float | None = None


def _members(pool_id: str) -> list[Member]:
    rows = repo.list_pool_members(pool_id)
    smes = {s.id: s for s in repo.list_smes([r.sme_id for r in rows if r.sme_id])}
    products = {p.id: p for p in repo.list_products([r.product_id for r in rows if r.product_id])}
    out = []
    for r in rows:
        sme = smes.get(r.sme_id or "")
        prod = products.get(r.product_id or "")
        out.append(Member(
            sme_id=r.sme_id or r.id, name=sme.name if sme else "Unknown SME", pallets=r.pallets,
            ready_date=r.ready_date, cert_expiry=r.cert_expiry, shelf_life_days=r.shelf_life_days,
            importer_deadline=r.importer_deadline, is_user=not r.is_simulated, is_simulated=r.is_simulated,
            product=prod.name if prod else None,
        ))
    return out


def _sailings(pool) -> list[SailingIn]:
    today = date.today()
    return [SailingIn(s.id, s.cutoff_date, s.etd, s.eta, s.capacity_pallets)
            for s in repo.list_sailings(pool.port_to, pool.storage) if s.cutoff_date >= today]


def pool_view(pool_id: str) -> dict[str, Any]:
    pool = repo.get_pool(pool_id)
    members = _members(pool_id)
    sailings = _sailings(pool)
    usd_myr = get_settings().usd_myr_rate
    options = pooling.options_table(members, sailings, usd_myr)
    by_id = {m.sme_id: m for m in members}
    for o in options:
        o["layout"] = pooling.layout(o["loaded"], by_id)
        for e in o["excluded"]:
            e["reason_text"] = REASON_TEXT.get(e["reason"], e["reason"])
    run = repo.latest_schedule_run(pool_id)
    return {
        "pool": pool.model_dump(mode="json"),
        "members": [{"sme_id": m.sme_id, "name": m.name, "product": m.product, "pallets": m.pallets,
                     "ready_date": m.ready_date.isoformat(),
                     "cert_expiry": m.cert_expiry.isoformat() if m.cert_expiry else None,
                     "shelf_life_days": m.shelf_life_days,
                     "importer_deadline": m.importer_deadline.isoformat() if m.importer_deadline else None,
                     "is_user": m.is_user, "is_simulated": m.is_simulated} for m in members],
        "options": options,
        "container_cost_usd": pooling.CONTAINER_COST_USD,
        "usd_myr": usd_myr,
        "cost_note": COST_NOTE,
        "recommendation": run.recommendation if run else None,
    }


@router.post("/join")
def join(body: JoinBody):
    case = repo.get_export_case(body.case_id)
    product = repo.get_product(case.product_id)
    if body.storage != "ambient":
        return {"status": "reefer_unavailable", "message": "Reefer pool: not available in the demo."}
    port_to = PORTS.get(case.destination)
    if port_to is None:
        return {"status": "not_seeded", "message": f"No pool for {case.destination} in the demo."}
    pool = repo.find_pool(PORT_FROM, port_to, body.storage)
    if pool is None:
        return {"status": "not_seeded",
                "message": "Singapore pool: not seeded in the demo." if case.destination == "SG"
                else f"{port_to} pool: not seeded in the demo."}
    repo.remove_pool_member(pool.id, product.id)  # re-joining replaces the earlier entry
    repo.add_pool_member({
        "pool_id": pool.id, "sme_id": product.sme_id, "product_id": product.id, "pallets": body.pallets,
        "pickup_state": body.pickup_state, "pickup_address": body.pickup_address,
        "ready_date": body.ready_date, "storage": body.storage, "gross_weight_kg": body.gross_weight_kg,
        "cert_expiry": product.cert_expiry, "shelf_life_days": product.shelf_life_days,
        "importer_deadline": None, "is_simulated": False,
    })
    return {"status": "joined", "pool_id": pool.id, **pool_view(pool.id)}


@router.get("/{pool_id}")
def get_pool(pool_id: str):
    return pool_view(pool_id)


@router.post("/{pool_id}/schedule")
async def schedule(pool_id: str, cached: bool = False):
    view = pool_view(pool_id)
    pool = repo.get_pool(pool_id)
    members = _members(pool_id)
    sailings = _sailings(pool)
    if not sailings:
        raise HTTPException(409, "No upcoming sailings for this pool. Re-run the seed for today's dates.")
    options = [{k: v for k, v in o.items() if k != "layout"} for o in view["options"]]
    user = next((m for m in members if m.is_user), None)
    member_table = [{k: v for k, v in m.items() if k != "is_simulated"} for m in view["members"]]

    rec = await generate(
        "L1", ScheduleRecommendation, system=prompts.L1_SCHEDULE, tier="reason", cached=cached,
        prompt=(f"Today: {date.today().isoformat()}\nCurrent user sme_id: {user.sme_id if user else 'none'}\n"
                f"Members:\n{dumps(member_table)}\n\nOptions table (computed by code):\n{dumps(options)}"),
    )
    out = rec.model_dump(mode="json")

    # Code after Gemini: validate every assignment against evaluate_sailing.
    valid_ids = {m.sme_id for m in members}
    assignments = [a for a in out["assignments"] if a["sme_id"] in valid_ids]
    assigned = {a["sme_id"] for a in assignments}
    chosen = next((o for o in options if o["sailing_id"] == out["recommended_sailing_id"]), None)
    problems = [] if chosen else [f"unknown sailing {out['recommended_sailing_id']}"]
    if chosen:
        fill = pooling.fallback_assignments(options, members, chosen)
        assignments += [a for a in fill if a["sme_id"] not in assigned]  # members the model skipped
        problems += pooling.validate_assignments(assignments, members, sailings)
    adjusted = bool(problems)
    out["agent_recommended_sailing_id"] = out["recommended_sailing_id"]
    if adjusted:
        chosen = pooling.best_feasible_option(options)
        assignments = pooling.fallback_assignments(options, members, chosen)
        out["recommended_sailing_id"] = chosen["sailing_id"]
    out["assignments"] = assignments
    out["adjusted_by_rules"] = adjusted
    out["rule_problems"] = problems
    out["messages"] = [m for m in out["messages"] if m["sme_id"] in valid_ids]
    names = {m.sme_id: m.name for m in members}
    for a in out["assignments"]:
        a["sme"] = names.get(a["sme_id"])
    for m in out["messages"]:
        m["sme"] = names.get(m["sme_id"])

    repo.insert_schedule_run(pool_id, options, out)
    repo.update_pool(pool_id, {"chosen_sailing_id": out["recommended_sailing_id"]})
    return pool_view(pool_id)


class MessageSend(BaseModel):
    sme_id: str
    subject: str
    body: str


@router.post("/{pool_id}/messages/send")
async def send_message(pool_id: str, body: MessageSend):
    names = {m.sme_id: m.name for m in _members(pool_id)}
    if body.sme_id not in names:
        raise HTTPException(404, "SME is not in this pool")
    to, prefix = email.resolve_recipient(names[body.sme_id], None)
    msg_id = await email.send(to, prefix + body.subject, body.body)
    return {"status": "sent", "sent_to": to, "id": msg_id}
