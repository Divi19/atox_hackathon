"""Pydantic output schemas for the 8 Gemini calls (PRD section 9).

Gemini schema rules: no free-key dicts (lists of {key, value} objects instead), dates as ISO strings,
enums as string literals.
"""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class FieldConfidence(BaseModel):
    field: str
    confidence: float


# ---- R1 / R2 ---------------------------------------------------------------------------------
Category = Literal["sauces_condiments", "biscuits_bakery", "coffee_tea_mixes", "snacks", "noodles",
                   "food_preparations", "beverages", "other"]
RiskFlag = Literal["meat", "poultry", "gelatin", "alcohol", "dairy", "seafood", "frozen"]
LabelLang = Literal["ms", "en", "zh", "id", "ar", "other"]


class LabelExtraction(BaseModel):
    product_name: str | None
    brand: str | None
    ingredients: list[str]
    allergens_stated: list[str]
    net_weight: str | None
    storage_text: str | None
    storage_class: Literal["ambient", "chilled", "frozen", "unknown"]
    shelf_life_text: str | None
    shelf_life_days: int | None
    manufacturer_name: str | None
    manufacturer_address: str | None
    label_languages: list[LabelLang]
    halal_logo_present: bool
    claims: list[str]
    category: Category
    risk_flags: list[RiskFlag]
    field_confidence: list[FieldConfidence]
    unreadable_fields: list[str]


class CertificateExtraction(BaseModel):
    certifier_name: str | None
    certifier_country: str | None
    certificate_number: str | None
    company_name: str | None
    product_scope: list[str]
    issue_date: str | None = Field(description="ISO date YYYY-MM-DD, or null")
    expiry_date: str | None = Field(description="ISO date YYYY-MM-DD, or null")
    field_confidence: list[FieldConfidence]


# ---- M1 / M2 / M3 ----------------------------------------------------------------------------
class CountryLine(BaseModel):
    country: str
    one_line: str


class MarketExplanation(BaseModel):
    recommended_country: str
    summary: str = Field(description="At most 2 sentences")
    per_country: list[CountryLine]


class ShortlistItem(BaseModel):
    buyer_id: str
    reason: str = Field(description="At most 25 words, only from the given fields")
    fit: Literal["high", "medium"]


class BuyerShortlist(BaseModel):
    top: list[ShortlistItem]


class OutreachDraft(BaseModel):
    subject: str
    body: str = Field(description="At most 180 words")
    language: str


# ---- E1 / E2 ---------------------------------------------------------------------------------
WhoActs = Literal["exporter", "importer", "both", "authority"]


class TaskItem(BaseModel):
    rule_id: str
    applies: bool
    why: str = Field(description="At most 30 words")
    action: str = Field(description="At most 25 words")
    who_acts: WhoActs
    documents_needed: list[str]


class ExportTaskList(BaseModel):
    tasks: list[TaskItem]
    summary: str = Field(description="At most 3 sentences")


class LabelElement(BaseModel):
    label_element: str
    rule_id: str
    present: Literal["yes", "no", "unclear"]
    evidence_text: str | None
    box_2d: list[int] | None = Field(description="[ymin, xmin, ymax, xmax] scaled 0-1000, or null")
    image: int | None = Field(description="Index of the photo box_2d is drawn on: 0 = front, then the other views "
                                          "in the order given; null when box_2d is null")
    who_fixes: Literal["exporter", "importer"]
    note: str = Field(description="At most 20 words")


class LabelGap(BaseModel):
    elements: list[LabelElement]


# ---- L1 --------------------------------------------------------------------------------------
class Assignment(BaseModel):
    sme_id: str
    sailing_id: str | None
    note: str = Field(description="At most 20 words")


class SMEMessage(BaseModel):
    sme_id: str
    language: Literal["ms"]
    subject: str
    body: str = Field(description="At most 120 words")


class ScheduleRecommendation(BaseModel):
    recommended_sailing_id: str
    assignments: list[Assignment]
    rationale: str = Field(description="At most 60 words")
    tradeoffs: list[str] = Field(description="At most 3 bullets, each with numbers from the table")
    messages: list[SMEMessage]
