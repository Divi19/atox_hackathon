"""Code after R1 + R2 (PRD 9.0): HS4 mapping, fields to confirm, halal_status."""
from __future__ import annotations

import re
from datetime import date
from typing import Any

from app.ai.schemas import CertificateExtraction, LabelExtraction

CATEGORY_HS4 = {
    "sauces_condiments": ["2103"],
    "biscuits_bakery": ["1905"],
    "coffee_tea_mixes": ["2101"],
    "snacks": ["1904", "2008"],
    "noodles": ["1902"],
    "food_preparations": ["2106"],
    "beverages": ["2202"],
}

# Certifiers the knowledge base recognises for registration (PRD 9.0: JAKIM, or on the recognised list).
RECOGNISED_CERTIFIERS = ["jakim", "jabatan kemajuan islam malaysia"]
CONFIDENCE_THRESHOLD = 0.7

# Product field ← (source, extraction field)
LABEL_FIELDS = {
    "name": "product_name", "brand": "brand", "category": "category", "ingredients": "ingredients",
    "net_weight": "net_weight", "storage_class": "storage_class", "shelf_life_days": "shelf_life_days",
    "label_languages": "label_languages", "risk_flags": "risk_flags", "manufacturer_name": "manufacturer_name",
    "manufacturer_address": "manufacturer_address",
}
CERT_FIELDS = {
    "cert_certifier": "certifier_name", "cert_number": "certificate_number", "cert_scope": "product_scope",
    "cert_expiry": "expiry_date",
}
EMPTY_OK = {"risk_flags"}
EDITABLE_FIELDS = set(LABEL_FIELDS) | set(CERT_FIELDS) | {"hs4"}


def hs4_for(category: str | None) -> str | None:
    codes = CATEGORY_HS4.get(category or "")
    return codes[0] if codes else None


def hs4_candidates(category: str | None, hs4: str | None) -> list[str]:
    out = [hs4] if hs4 else []
    return out + [c for c in CATEGORY_HS4.get(category or "", []) if c not in out]


def parse_iso(d: Any) -> date | None:
    if isinstance(d, date):
        return d
    if not d:
        return None
    try:
        return date.fromisoformat(str(d)[:10])
    except ValueError:
        return None


def _empty(v: Any) -> bool:
    return v is None or v == "" or v == []


def build_profile(label: LabelExtraction, cert: CertificateExtraction) -> tuple[dict[str, Any], dict[str, Any]]:
    """Returns (product columns, field_status)."""
    profile: dict[str, Any] = {}
    status: dict[str, Any] = {}
    lconf = {c.field: c.confidence for c in label.field_confidence}
    cconf = {c.field: c.confidence for c in cert.field_confidence}
    for col, f in LABEL_FIELDS.items():
        v = getattr(label, f)
        profile[col] = v
        conf = lconf.get(f)
        empty = _empty(v) and col not in EMPTY_OK  # no risk flags printed is a valid answer, not a gap
        missing = empty or f in label.unreadable_fields
        status[col] = {"status": "missing" if empty else "extracted", "confidence": conf,
                       "confirm": missing or (conf is not None and conf < CONFIDENCE_THRESHOLD)}
    for col, f in CERT_FIELDS.items():
        v = getattr(cert, f)
        if col == "cert_expiry":
            v = parse_iso(v)
        profile[col] = v
        conf = cconf.get(f)
        status[col] = {"status": "missing" if _empty(v) else "extracted", "confidence": conf,
                       "confirm": _empty(v) or (conf is not None and conf < CONFIDENCE_THRESHOLD)}
    profile["hs4"] = hs4_for(label.category)
    status["hs4"] = {"status": "extracted" if profile["hs4"] else "missing", "confidence": None,
                     "confirm": profile["hs4"] is None}
    return profile, status


_STOP = {"sdn", "bhd", "berhad", "enterprise", "ent", "trading", "industries", "industry", "food", "foods",
         "products", "product", "the", "and", "&", "plt", "m", "malaysia"}


def _tokens(name: str) -> set[str]:
    return {t for t in re.split(r"[^a-z0-9]+", name.lower()) if t and t not in _STOP}


def names_match(a: str | None, b: str | None) -> bool:
    """Loose company-name match: half of the smaller set of significant words overlap."""
    if not a or not b:
        return False
    ta, tb = _tokens(a), _tokens(b)
    if not ta or not tb:
        return a.strip().lower() == b.strip().lower()
    return len(ta & tb) / min(len(ta), len(tb)) >= 0.5


def certifier_recognised(certifier: str | None) -> bool:
    c = (certifier or "").lower()
    return any(r in c for r in RECOGNISED_CERTIFIERS)


def halal_status(product: dict[str, Any], cert_company: str | None, today: date | None = None) -> tuple[str, list[str]]:
    """verified_on_registration only if certifier recognised, expiry after today, company ~ manufacturer."""
    today = today or date.today()
    reasons = []
    if not certifier_recognised(product.get("cert_certifier")):
        reasons.append("Certifier is not JAKIM or is unreadable.")
    expiry = parse_iso(product.get("cert_expiry"))
    if expiry is None:
        reasons.append("Certificate expiry date is missing.")
    elif expiry <= today:
        reasons.append(f"Certificate expired on {expiry.isoformat()}.")
    if not names_match(cert_company, product.get("manufacturer_name")):
        reasons.append("Company on the certificate does not match the manufacturer on the label.")
    return ("verified_on_registration" if not reasons else "needs_review"), reasons
