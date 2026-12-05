"""Typed queries over the tables in supabase/schema.sql. Routers and services only use these."""
from __future__ import annotations

from typing import Any

from fastapi import HTTPException

from app.db import get_store
from app.models import (
    AIRun, Buyer, ExportCase, LabelGapRow, Outreach, Pool, PoolMember, Product, RuleCard, Sailing,
    ScheduleRun, SME, Task,
)


def _one(rows: list[dict[str, Any]], what: str) -> dict[str, Any]:
    if not rows:
        raise HTTPException(404, f"{what} not found")
    return rows[0]


# ---- smes / products -------------------------------------------------------------------------
def create_sme(name: str, state: str | None, contact_email: str | None) -> SME:
    return SME(**get_store().insert("smes", {"name": name, "state": state, "contact_email": contact_email}))


def get_sme(sme_id: str) -> SME:
    return SME(**_one(get_store().select("smes", {"id": sme_id}), "SME"))


def list_smes(ids: list[str] | None = None) -> list[SME]:
    rows = get_store().select("smes")
    return [SME(**r) for r in rows if ids is None or r["id"] in ids]


def create_product(row: dict[str, Any]) -> Product:
    return Product(**get_store().insert("products", row))


def get_product(product_id: str) -> Product:
    return Product(**_one(get_store().select("products", {"id": product_id}), "Product"))


def update_product(product_id: str, patch: dict[str, Any]) -> Product:
    return Product(**_one(get_store().update("products", {"id": product_id}, patch), "Product"))


def list_products(ids: list[str] | None = None) -> list[Product]:
    return [Product(**r) for r in get_store().select("products") if ids is None or r["id"] in ids]


# ---- rule cards ------------------------------------------------------------------------------
def list_rule_cards(country: str | None = None, side: str | None = None) -> list[RuleCard]:
    match: dict[str, Any] = {}
    if country:
        match["country"] = country
    if side:
        match["side"] = side
    return [RuleCard(**r) for r in get_store().select("rule_cards", match)]


# ---- export cases / tasks / label gaps -------------------------------------------------------
def create_export_case(row: dict[str, Any]) -> ExportCase:
    return ExportCase(**get_store().insert("export_cases", row))


def get_export_case(case_id: str) -> ExportCase:
    return ExportCase(**_one(get_store().select("export_cases", {"id": case_id}), "Export case"))


def update_export_case(case_id: str, patch: dict[str, Any]) -> ExportCase:
    return ExportCase(**_one(get_store().update("export_cases", {"id": case_id}, patch), "Export case"))


def insert_tasks(rows: list[dict[str, Any]]) -> list[Task]:
    return [Task(**r) for r in get_store().insert_many("tasks", rows)]


def list_tasks(case_id: str) -> list[Task]:
    return [Task(**r) for r in get_store().select("tasks", {"case_id": case_id}, order="sort")]


def get_task(task_id: str) -> Task:
    return Task(**_one(get_store().select("tasks", {"id": task_id}), "Task"))


def update_task(task_id: str, patch: dict[str, Any]) -> Task:
    return Task(**_one(get_store().update("tasks", {"id": task_id}, patch), "Task"))


def insert_label_gap(case_id: str, elements: list[dict[str, Any]]) -> LabelGapRow:
    return LabelGapRow(**get_store().insert("label_gaps", {"case_id": case_id, "elements": elements}))


def latest_label_gap(case_id: str) -> LabelGapRow | None:
    rows = get_store().select("label_gaps", {"case_id": case_id}, order="created_at", desc=True, limit=1)
    return LabelGapRow(**rows[0]) if rows else None


# ---- buyers / outreach -----------------------------------------------------------------------
def _buyer(r: dict[str, Any]) -> Buyer:
    ev = r.get("evidence") or {}
    return Buyer(**{**r,
                    "evidence_type": r.get("evidence_type") or ev.get("evidence_type")
                    or ("registry" if r.get("country") == "ID" else None),
                    "match_strength": r.get("match_strength") or ev.get("match_strength")})


def list_buyers(country: str | None = None) -> list[Buyer]:
    return [_buyer(r) for r in get_store().select("buyers", {"country": country} if country else None)]


def get_buyer(buyer_id: str) -> Buyer:
    return _buyer(_one(get_store().select("buyers", {"buyer_id": buyer_id}), "Buyer"))


def create_outreach(row: dict[str, Any]) -> Outreach:
    return Outreach(**get_store().insert("outreach", row))


def get_outreach(outreach_id: str) -> Outreach:
    return Outreach(**_one(get_store().select("outreach", {"id": outreach_id}), "Outreach"))


def update_outreach(outreach_id: str, patch: dict[str, Any]) -> Outreach:
    return Outreach(**_one(get_store().update("outreach", {"id": outreach_id}, patch), "Outreach"))


# ---- pooling ---------------------------------------------------------------------------------
def list_sailings(port_to: str | None = None, storage: str | None = None) -> list[Sailing]:
    match = {k: v for k, v in {"port_to": port_to, "storage": storage}.items() if v}
    return [Sailing(**r) for r in get_store().select("sailings", match, order="etd")]


def find_pool(port_from: str, port_to: str, storage: str) -> Pool | None:
    rows = get_store().select("pools", {"port_from": port_from, "port_to": port_to, "storage": storage})
    return Pool(**rows[0]) if rows else None


def get_pool(pool_id: str) -> Pool:
    return Pool(**_one(get_store().select("pools", {"id": pool_id}), "Pool"))


def update_pool(pool_id: str, patch: dict[str, Any]) -> Pool:
    return Pool(**_one(get_store().update("pools", {"id": pool_id}, patch), "Pool"))


def list_pool_members(pool_id: str) -> list[PoolMember]:
    return [PoolMember(**r) for r in get_store().select("pool_members", {"pool_id": pool_id})]


def remove_pool_member(pool_id: str, product_id: str) -> None:
    get_store().delete("pool_members", {"pool_id": pool_id, "product_id": product_id})


def add_pool_member(row: dict[str, Any]) -> PoolMember:
    return PoolMember(**get_store().insert("pool_members", row))


def insert_schedule_run(pool_id: str, options: Any, recommendation: Any) -> ScheduleRun:
    return ScheduleRun(**get_store().insert("schedule_runs", {"pool_id": pool_id, "options": options,
                                                              "recommendation": recommendation}))


def latest_schedule_run(pool_id: str) -> ScheduleRun | None:
    rows = get_store().select("schedule_runs", {"pool_id": pool_id}, order="created_at", desc=True, limit=1)
    return ScheduleRun(**rows[0]) if rows else None


# ---- ai_runs ---------------------------------------------------------------------------------
def log_ai_run(call_type: str, model: str, input_hash: str, output: Any, latency_ms: int) -> None:
    get_store().insert("ai_runs", {"call_type": call_type, "model": model, "input_hash": input_hash,
                                   "output": output, "latency_ms": latency_ms})


def cached_ai_run(call_type: str, input_hash: str) -> AIRun | None:
    rows = get_store().select("ai_runs", {"call_type": call_type, "input_hash": input_hash},
                              order="created_at", desc=True, limit=1)
    return AIRun(**rows[0]) if rows else None


# ---- storage ---------------------------------------------------------------------------------
def upload_file(path: str, data: bytes, content_type: str) -> str:
    return get_store().upload(path, data, content_type)


def download_file(path: str) -> bytes:
    return get_store().download(path)
