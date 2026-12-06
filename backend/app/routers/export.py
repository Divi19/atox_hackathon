"""Export AI (PRD 9.2): the advisor. Guidance only."""
from __future__ import annotations

import asyncio
import logging
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app import repo
from app.ai import prompts
from app.ai.client import dumps, generate
from app.ai.schemas import ExportTaskList, LabelGap
from app.models import Product, RuleCard
from app.services.export_tasks import DESTINATIONS, compute_status, prefilter

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["export"])

DISCLAIMER = "Guidance only. Confirm with the authority named on each task."


class BuyerIn(BaseModel):
    buyer_id: str | None = None
    name: str | None = None
    address: str | None = None


class CaseIn(BaseModel):
    product_id: str
    destination: str
    buyer: BuyerIn | None = None


def _profile_for_ai(p: Product) -> dict[str, Any]:
    return {k: v for k, v in p.model_dump(mode="json").items() if k in {
        "name", "brand", "category", "hs4", "ingredients", "net_weight", "storage_class", "shelf_life_days",
        "label_languages", "risk_flags", "manufacturer_name", "cert_certifier", "cert_expiry", "halal_status"}}


def _cards_by_id() -> dict[str, RuleCard]:
    return {c.rule_id: c for c in repo.list_rule_cards()}


def _latest_gap(case_id: str):
    """Latest label check, or None. An unavailable label-check table must not block the checklist."""
    try:
        return repo.latest_label_gap(case_id)
    except Exception:
        log.exception("Could not read the label check for case %s", case_id)
        return None


def case_view(case_id: str) -> dict[str, Any]:
    case = repo.get_export_case(case_id)
    product = repo.get_product(case.product_id)
    cards = _cards_by_id()
    gap = _latest_gap(case_id)
    gap_elements = gap.elements if gap else None
    groups: dict[str, list[dict[str, Any]]] = {"export": [], "import": []}
    for t in repo.list_tasks(case_id):
        card = cards.get(t.rule_id or "")
        if card is None:
            continue
        status = compute_status(card, t.user_marked_done, product, gap_elements)
        groups[card.side].append({
            **t.model_dump(mode="json"), "status": status,
            "requirement": card.requirement, "authority": card.authority, "source_url": card.source_url,
            "submit_url": card.submit_url, "source_clause": card.source_clause, "card_status": card.status, "topic": card.topic,
            "last_reviewed": card.last_reviewed.isoformat() if card.last_reviewed else None,
        })
    applicable = [t for g in groups.values() for t in g if t["applies"]]
    return {
        "case": case.model_dump(mode="json"),
        "destination_name": DESTINATIONS.get(case.destination, case.destination),
        "product": {"id": product.id, "name": product.name, "brand": product.brand, "category": product.category,
                    "has_label_image": bool(product.label_image_path),
                    "label_views": [v["view"] for v in (product.extraction or {}).get("label_views") or [] if v.get("path")],
                    "storage_class": product.storage_class,
                    "halal_status": product.halal_status},
        "disclaimer": DISCLAIMER,
        "groups": [
            {"side": "export", "title": "Malaysia export", "tasks": groups["export"]},
            {"side": "import", "title": f"{DESTINATIONS.get(case.destination, case.destination)} import",
             "tasks": groups["import"]},
        ],
        "progress": {"done": sum(1 for t in applicable if t["status"] == "done"), "total": len(applicable)},
        "label_gap": gap.model_dump(mode="json") if gap else None,
    }


@router.post("/export-cases")
async def create_case(body: CaseIn, cached: bool = False):
    if body.destination not in DESTINATIONS:
        raise HTTPException(422, f"Unknown destination {body.destination}")
    product = repo.get_product(body.product_id)
    buyer = body.buyer or BuyerIn()
    if buyer.buyer_id and not buyer.name:
        b = repo.get_buyer(buyer.buyer_id)
        buyer.name = b.company
    cards = prefilter(repo.list_rule_cards(), product, body.destination)

    e1 = generate(
        "E1", ExportTaskList, system=prompts.E1_TASKS, tier="reason", cached=cached,
        prompt=(f"Destination: {body.destination} ({DESTINATIONS[body.destination]})\n"
                f"Importer/buyer known: {'yes' if (buyer.buyer_id or buyer.name) else 'no'}\n"
                f"Product profile:\n{dumps(_profile_for_ai(product))}\n\n"
                f"Requirement cards:\n" + dumps([{"rule_id": c.rule_id, "side": c.side, "requirement": c.requirement,
                                                 "who_acts": c.who_acts, "documents_needed": c.documents_needed,
                                                 "status": c.status} for c in cards])),
    )
    # Run the label check alongside task generation. A failed label check never blocks the case.
    if product.label_image_path:
        result, gap_out = await asyncio.gather(e1, _compute_label_gap(product, body.destination, cached),
                                               return_exceptions=True)
    else:
        result, gap_out = await e1, None
    if isinstance(result, BaseException):
        raise result
    gap_elements: list[dict[str, Any]] | None = None
    if isinstance(gap_out, BaseException):
        log.warning("Auto label check failed for product %s: %r", product.id, gap_out)
    else:
        gap_elements = gap_out

    case = repo.create_export_case({"product_id": product.id, "destination": body.destination,
                                    "buyer_id": buyer.buyer_id, "buyer_name": buyer.name,
                                    "buyer_address": buyer.address, "summary": result.summary})
    by_id = {c.rule_id: c for c in cards}
    ai_tasks = {t.rule_id: t for t in result.tasks if t.rule_id in by_id}  # drop rule_ids not in the input
    rows = []
    for i, c in enumerate(cards):
        t = ai_tasks.get(c.rule_id)
        rows.append({
            "case_id": case.id, "rule_id": c.rule_id, "side": c.side, "sort": i,
            "applies": t.applies if t else True,
            "why": t.why if t else "Not assessed by AI; shown from the knowledge base.",
            "action": t.action if t else c.requirement,
            "who_acts": t.who_acts if t else c.who_acts,
            "documents_needed": (t.documents_needed if t else None) or c.documents_needed,
            "status": compute_status(c, False, product, gap_elements),
            "user_marked_done": False,
        })
    repo.insert_tasks(rows)
    if gap_elements is not None:
        try:
            repo.insert_label_gap(case.id, gap_elements)
        except Exception:  # the case exists already; the user can re-run the check from the button
            log.exception("Could not save the auto label check for case %s", case.id)
    return case_view(case.id)


@router.get("/export-cases/{case_id}")
def get_case(case_id: str):
    return case_view(case_id)


class TaskPatch(BaseModel):
    user_marked_done: bool


@router.patch("/tasks/{task_id}")
def patch_task(task_id: str, body: TaskPatch):
    t = repo.get_task(task_id)
    case = repo.get_export_case(t.case_id)
    product = repo.get_product(case.product_id)
    card = _cards_by_id().get(t.rule_id or "")
    gap = _latest_gap(case.id)
    status = compute_status(card, body.user_marked_done, product, gap.elements if gap else None) if card else None
    repo.update_task(task_id, {"user_marked_done": body.user_marked_done, "status": status})
    return case_view(case.id)


async def _compute_label_gap(product: Product, destination: str, cached: bool) -> list[dict[str, Any]]:
    """Run the E2 label check for a product and destination. Returns the elements; storing them is the caller's job."""
    if not product.label_image_path:
        raise HTTPException(409, "No label photo on file for this product. Register with a label photo first.")
    label_cards: list[RuleCard] = []
    # One check per label element: when two cards name the same element (ID-FOOD-001 and ID-LABEL-002-ML both
    # name bpom_ml_number), keep the label card.
    for c in sorted((c for c in prefilter(repo.list_rule_cards(), product, destination)
                     if c.side == "import" and c.label_element), key=lambda c: "-LABEL-" not in c.rule_id):
        if all(c.label_element != k.label_element for k in label_cards):
            label_cards.append(c)
    if not label_cards:
        raise HTTPException(409, f"No label requirement cards for {destination}.")
    image = repo.download_file(product.label_image_path)
    mime = (product.extraction or {}).get("label_mime", "image/jpeg")
    images = [(image, mime)]
    for v in (product.extraction or {}).get("label_views") or []:  # back and side views, if registered
        try:
            images.append((repo.download_file(v["path"]), v.get("mime", "image/jpeg")))
        except Exception:
            pass
    elements_in = [{"label_element": c.label_element, "rule_id": c.rule_id, "requirement": c.requirement,
                    "who_acts": c.who_acts} for c in label_cards]
    result = await generate(
        "E2", LabelGap, system=prompts.E2_LABEL, tier="fast", cached=cached, images=images,
        prompt=("Images are in this order: front (image 0), then back and side views (image 1, 2, 3) if present. "
                "Draw box_2d on the photo where the element is printed and give that photo's index in image.\n"
                if len(images) > 1 else "") +
        f"Destination: {DESTINATIONS.get(destination)}\nRequired label elements:\n{dumps(elements_in)}",
    )
    valid = {(c.label_element, c.rule_id): c for c in label_cards}
    elements = []
    for e in result.elements:
        c = valid.get((e.label_element, e.rule_id))
        if c is None:
            continue
        d = e.model_dump(mode="json")
        if c.who_acts == "importer":
            d["who_fixes"] = "importer"
        if d["box_2d"] is not None and (len(d["box_2d"]) != 4 or d["present"] != "yes"):
            d["box_2d"] = None
        if d["box_2d"] is not None and d.get("image") is None:
            d["image"] = 0  # no photo index given: the box is on the front
        if d["box_2d"] is not None and not 0 <= d["image"] < len(images):
            d["box_2d"] = None  # points at a photo that isn't on file: drop it rather than draw it in the wrong place
        if d["box_2d"] is None:
            d["image"] = None
        d["requirement"] = c.requirement
        d["source_url"] = c.source_url
        elements.append(d)
    seen = {(e["label_element"], e["rule_id"]) for e in elements}
    for (el, rid), c in valid.items():  # anything the model skipped is "unclear", never silently "present"
        if (el, rid) not in seen:
            elements.append({"label_element": el, "rule_id": rid, "present": "unclear", "evidence_text": None,
                             "box_2d": None, "image": None, "who_fixes": "importer" if c.who_acts == "importer" else "exporter",
                             "note": "Not assessed by AI.", "requirement": c.requirement, "source_url": c.source_url})
    return elements


@router.post("/export-cases/{case_id}/label-gap")
async def label_gap(case_id: str, cached: bool = False):
    case = repo.get_export_case(case_id)
    product = repo.get_product(case.product_id)
    elements = await _compute_label_gap(product, case.destination, cached)
    repo.insert_label_gap(case_id, elements)
    return case_view(case_id)
