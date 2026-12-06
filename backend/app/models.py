"""Typed rows for every table in supabase/schema.sql (PRD section 8).

Dates come back from Postgres/PostgREST as ISO strings; pydantic parses them into date/datetime.
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, field_validator

StorageClass = Literal["ambient", "chilled", "frozen", "unknown"]
HalalStatus = Literal["verified_on_registration", "needs_review"]
WhoActs = Literal["exporter", "importer", "both", "authority"]
TaskStatus = Literal["done", "pending", "needs_review"]
CardStatus = Literal["VERIFIED", "UNVERIFIED"]


class Row(BaseModel):
    model_config = ConfigDict(extra="ignore")


def as_str_list(v: Any) -> list[str]:
    """A list field stored as text (e.g. a row edited by hand) becomes a list instead of breaking the load:
    text is split on commas, null becomes [], and empty items are dropped."""
    if v is None:
        return []
    if isinstance(v, str):
        return [x.strip() for x in v.split(",") if x.strip()]
    if isinstance(v, (list, tuple)):
        return [str(x).strip() for x in v if x is not None and str(x).strip()]
    return [str(v)]


class SME(Row):
    id: str
    name: str
    state: str | None = None
    contact_email: str | None = None
    is_simulated: bool = False
    created_at: datetime | None = None


class Product(Row):
    id: str
    sme_id: str | None = None
    name: str | None = None
    brand: str | None = None
    category: str | None = None
    hs4: str | None = None
    ingredients: list[str] = []
    net_weight: str | None = None
    storage_class: str | None = None
    shelf_life_days: int | None = None
    label_languages: list[str] = []
    risk_flags: list[str] = []
    manufacturer_name: str | None = None
    manufacturer_address: str | None = None
    cert_certifier: str | None = None
    cert_number: str | None = None
    cert_scope: list[str] = []
    cert_expiry: date | None = None
    halal_status: str = "needs_review"
    label_image_path: str | None = None
    cert_image_path: str | None = None
    extraction: dict[str, Any] | None = None
    field_status: dict[str, Any] | None = None
    created_at: datetime | None = None

    _lists = field_validator("ingredients", "label_languages", "risk_flags", "cert_scope", mode="before")(
        lambda v: as_str_list(v))


class RuleCard(Row):
    rule_id: str
    side: Literal["export", "import"]
    country: str
    topic: str | None = None
    requirement: str
    applies_to: list[str] = ["all_food"]
    flags_required: list[str] = []
    who_acts: str
    documents_needed: list[str] = []
    evidence_key: str | None = None
    label_element: str | None = None
    authority: str | None = None
    source_url: str | None = None
    submit_url: str | None = None  # where the document is submitted, when the team has verified a link
    source_clause: str | None = None
    effective_from: date | None = None
    last_reviewed: date | None = None
    status: str


class ExportCase(Row):
    id: str
    product_id: str | None = None
    destination: str
    buyer_id: str | None = None
    buyer_name: str | None = None
    buyer_address: str | None = None
    summary: str | None = None
    created_at: datetime | None = None


class Task(Row):
    id: str
    case_id: str
    rule_id: str | None = None
    side: str | None = None
    applies: bool | None = None
    why: str | None = None
    action: str | None = None
    documents_needed: list[str] | None = None
    who_acts: str | None = None
    status: str | None = None
    user_marked_done: bool = False
    sort: int | None = None


class LabelGapRow(Row):
    id: str
    case_id: str
    elements: list[dict[str, Any]] = []
    created_at: datetime | None = None


class Buyer(Row):
    buyer_id: str
    company: str | None = None
    country: str | None = None
    city: str | None = None
    categories: list[str] | None = None
    hs4: list[str] | None = None
    min_order_pallets: int | None = None
    accepted_certifiers: list[str] | None = None
    language: str | None = None
    contact_name: str | None = None
    email: str | None = None
    public_contact: dict[str, Any] | None = None
    evidence: dict[str, Any] | None = None
    status: str | None = None
    is_simulated: bool = False
    evidence_type: str | None = None
    match_strength: str | None = None


class Outreach(Row):
    id: str
    product_id: str | None = None
    buyer_id: str | None = None
    language: str | None = None
    subject: str | None = None
    body: str | None = None
    status: str = "drafted"
    sent_to: str | None = None
    sent_at: datetime | None = None
    created_at: datetime | None = None


class Sailing(Row):
    id: str
    port_from: str | None = None
    port_to: str | None = None
    cutoff_date: date
    etd: date
    eta: date
    container: str = "20ft"
    capacity_pallets: int = 10
    storage: str = "ambient"
    is_simulated: bool = True


class Pool(Row):
    id: str
    port_from: str | None = None
    port_to: str | None = None
    storage: str | None = None
    container: str = "20ft"
    capacity_pallets: int = 10
    chosen_sailing_id: str | None = None
    is_simulated: bool = True


class PoolMember(Row):
    id: str
    pool_id: str
    sme_id: str | None = None
    product_id: str | None = None
    pallets: int
    pickup_state: str | None = None
    pickup_address: str | None = None
    ready_date: date
    storage: str
    gross_weight_kg: float | None = None
    cert_expiry: date | None = None
    shelf_life_days: int | None = None
    importer_deadline: date | None = None
    is_simulated: bool = True


class ScheduleRun(Row):
    id: str
    pool_id: str
    options: Any = None
    recommendation: Any = None
    created_at: datetime | None = None


class AIRun(Row):
    id: str
    call_type: str | None = None
    model: str | None = None
    input_hash: str | None = None
    output: Any = None
    latency_ms: int | None = None
    created_at: datetime | None = None
