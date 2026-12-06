"""Export AI code steps (PRD 9.2): card pre-filter and code-computed task status."""
from __future__ import annotations

from datetime import date
from typing import Any

from app.models import Product, RuleCard
from app.services.registration import certifier_recognised

DESTINATIONS = {"ID": "Indonesia", "SG": "Singapore", "BN": "Brunei", "SA": "Saudi Arabia", "AE": "UAE"}


def prefilter(cards: list[RuleCard], product: Product, destination: str, today: date | None = None) -> list[RuleCard]:
    today = today or date.today()
    flags = set(product.risk_flags or [])
    out = []
    for c in cards:
        side_ok = (c.side == "export" and c.country == "MY") or (c.side == "import" and c.country == destination)
        if not side_ok:
            continue
        applies_to = c.applies_to or ["all_food"]
        if "all_food" not in applies_to and (product.category or "") not in applies_to:
            continue
        if not set(c.flags_required or []).issubset(flags):  # every required flag must be on the product
            continue
        if c.effective_from and c.effective_from > today:
            continue
        out.append(c)
    # Malaysia export side first, then destination import; stable by rule_id inside each.
    return sorted(out, key=lambda c: (c.side != "export", c.rule_id))


def bahasa_present(label_gap_elements: list[dict[str, Any]] | None) -> bool:
    return any(e.get("label_element") == "bahasa_indonesia_text" and e.get("present") == "yes"
               for e in label_gap_elements or [])


def evidence_satisfied(key: str | None, product: Product, label_gap_elements: list[dict[str, Any]] | None,
                       today: date | None = None) -> bool:
    if not key:
        return False
    today = today or date.today()
    if key == "halal_cert_valid":
        return certifier_recognised(product.cert_certifier) and product.cert_expiry is not None and product.cert_expiry > today
    if key.startswith("label_lang:"):
        lang = key.split(":", 1)[1]
        if lang == "id":  # never auto-completes from R1: Malay and Indonesian are easy to confuse
            return bahasa_present(label_gap_elements)
        return lang in (product.label_languages or [])
    return False


def compute_status(card: RuleCard, user_marked_done: bool, product: Product,
                   label_gap_elements: list[dict[str, Any]] | None) -> str:
    """done | pending | needs_review. Computed by code, never by Gemini."""
    if user_marked_done:
        return "done"
    if card.status != "VERIFIED":
        return "needs_review"
    if evidence_satisfied(card.evidence_key, product, label_gap_elements):
        return "done"
    if card.label_element and any(
            e.get("label_element") == card.label_element and e.get("rule_id") == card.rule_id and e.get("present") == "yes"
            for e in label_gap_elements or []):
        return "done"
    return "pending"
