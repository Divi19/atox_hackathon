"""Buyer matching: code filter and rank (PRD 9.1 B), before M2 picks the top 3."""
from __future__ import annotations

from typing import Any

from app.models import Buyer, Product
from app.services.registration import hs4_candidates

CATEGORY_WORDS = {
    "sauces_condiments": "sauces", "biscuits_bakery": "biscuits", "coffee_tea_mixes": "coffee and tea mixes",
    "snacks": "snacks", "noodles": "noodles", "food_preparations": "food preparations", "beverages": "beverages",
}


def _certifier_key(product: Product) -> str:
    c = (product.cert_certifier or "").upper()
    return "JAKIM" if "JAKIM" in c or "KEMAJUAN ISLAM" in c else c


def evidence_line(b: Buyer, product: Product) -> str:
    ev = b.evidence or {}
    if b.evidence_type == "registry":
        n, s = ev.get("jakim_products_valid"), ev.get("malaysian_suppliers_count")
        cats = ", ".join(CATEGORY_WORDS.get(c, c) for c in (b.categories or [])[:2])
        line = f"Imports {n} JAKIM-certified products from {s} Malaysian companies"
        return f"{line}, incl. {cats}" if cats else line
    src = "company website" if b.evidence_type == "company_website" else (b.evidence_type or "public source")
    brands = ev.get("malaysian_suppliers_sample") or []
    if b.match_strength == "malaysian_brand" and brands:
        return f"Distributes Malaysian brand {', '.join(brands[:2])} ({src})"
    cats = " and ".join(CATEGORY_WORDS.get(c, c) for c in (b.categories or [])[:2]) or "food"
    return f"Imports {cats}; no Malaysian brand on record ({src})"


def match(buyers: list[Buyer], product: Product, country: str, limit: int = 8) -> list[dict[str, Any]]:
    cert = _certifier_key(product)
    hs4s = set(hs4_candidates(product.category, product.hs4))
    candidates = []
    for b in buyers:
        if b.country != country:
            continue
        flags = []
        if b.accepted_certifiers is None:
            flags.append("halal certifier acceptance not confirmed")
        elif cert not in [c.upper() for c in b.accepted_certifiers]:
            continue
        if hs4s & set(b.hs4 or []):
            match_on = "hs4"
        elif product.category and product.category in (b.categories or []):
            match_on = "category"
        else:
            continue
        if b.min_order_pallets is None:
            flags.append("MOQ unknown: ask buyer")
        ev = b.evidence or {}
        valid = ev.get("jakim_products_valid")
        if b.evidence_type == "registry" and valid == 0:
            flags.append("No currently valid JAKIM products on record")
        candidates.append((b, match_on, flags))

    def rank(item):
        b, match_on, _ = item
        ev = b.evidence or {}
        if b.evidence_type == "registry":
            group = 0
        elif b.match_strength == "malaysian_brand":
            group = 1
        else:
            group = 2
        valid = ev.get("jakim_products_valid") or 0
        zero_last = 1 if (group == 0 and valid == 0) else 0
        return (zero_last, group, match_on != "hs4", -valid, -(ev.get("malaysian_suppliers_count") or 0))

    candidates.sort(key=rank)
    return [{
        "buyer_id": b.buyer_id, "company": b.company, "country": b.country, "city": b.city,
        "categories": b.categories, "hs4": b.hs4, "evidence_type": b.evidence_type, "match_strength": b.match_strength,
        "evidence_line": evidence_line(b, product), "flags": flags, "matched_on": match_on,
        "evidence": {k: (b.evidence or {}).get(k) for k in ("jakim_products_registered", "jakim_products_valid",
                                                             "malaysian_suppliers_count", "malaysian_suppliers_sample",
                                                             "sample_products", "url", "note")},
        "contact_pending": not ((b.public_contact or {}).get("public_email")),
        "is_simulated": b.is_simulated,
    } for b, match_on, flags in candidates[:limit]]
