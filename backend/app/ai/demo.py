"""Demo mode: hardcoded AI results for the Aida Sambal Bilis demo, used when the request has cached=true.

The footer switch is on by default, so the demo never waits on Gemini. Turning it off makes every call go to Gemini live.

fixture(call_type, prompt) returns the output that call should give, in the shape of its response schema. R1 and R2 are
fixed (the Aida label and its specimen certificate). M1, M2, E1, E2 and L1 are built from the prompt, so they always
match the scores, candidates, requirement cards and sailings that code put in front of the model.

Timing is handled per request, not per call (see target_s and the middleware in app/main.py): the whole request takes
the target time, so database and upload time never adds on top of the wait.
"""
from __future__ import annotations

import json
import random
import re
from datetime import date
from typing import Any

# ---- Timing ------------------------------------------------------------------------------------------------------
# Total request time in demo mode. Export steps take 7–8 s so the checklist build is visible; other AI steps 3–6 s.
# The upper ends stop a little short so network time to the browser does not push a step past 8 s or 6 s.
_SLOW = [("POST", re.compile(r"^/api/export-cases/?$")),
         ("POST", re.compile(r"^/api/export-cases/[^/]+/label-gap/?$"))]
_NORMAL = [("POST", re.compile(r"^/api/register/?$")),
           ("GET", re.compile(r"^/api/market/[^/]+/?$")),
           ("GET", re.compile(r"^/api/buyers/match/?$")),
           ("POST", re.compile(r"^/api/pool/[^/]+/schedule/?$"))]


def target_s(method: str, path: str) -> float | None:
    """Total time a demo-mode request should take, or None for requests that are not AI steps."""
    if any(m == method and p.match(path) for m, p in _SLOW):
        return random.uniform(7.0, 7.7)
    if any(m == method and p.match(path) for m, p in _NORMAL):
        return random.uniform(3.0, 5.7)
    return None


# ---- Helpers -----------------------------------------------------------------------------------------------------
def _json_after(prompt: str, marker: str, until: str | None = None) -> Any:
    text = prompt.split(marker, 1)[1]
    if until:
        text = text.split(until, 1)[0]
    return json.loads(text.strip())


def _fc(fields: dict[str, float]) -> list[dict[str, Any]]:
    return [{"field": k, "confidence": v} for k, v in fields.items()]


# ---- R1 / R2: the Aida label and its specimen certificate --------------------------------------------------------
BEST_BEFORE = date(2027, 6, 15)


def _r1() -> dict[str, Any]:
    days_left = (BEST_BEFORE - date.today()).days
    return {
        "product_name": "Sambal Bilis – Anchovy Chilli Paste",
        "brand": "Aida",
        "ingredients": ["Dried chilli (35%)", "Anchovies (20%)", "Shallots", "Garlic", "Palm oil", "Sugar",
                        "Tamarind", "Salt", "Belacan (shrimp paste)"],
        "allergens_stated": ["Fish", "Crustacean"],
        "net_weight": "250 g",
        "storage_text": "Store in a cool, dry place. Refrigerate after opening and use a clean, dry spoon.",
        "storage_class": "ambient",
        "shelf_life_text": "Best before 15/06/2027 (batch A2612-03). No shelf-life period printed.",
        "shelf_life_days": days_left if days_left > 0 else None,
        "manufacturer_name": "AIDA PREMIUM SAMBAL SDN BHD",
        "manufacturer_address": "Lot 12, Jalan Industri 3, 08000 Sungai Petani, Kedah, Malaysia",
        "label_languages": ["en", "ms"],
        "halal_logo_present": True,
        "claims": ["Since 2014", "Sungai Petani"],
        "category": "sauces_condiments",
        "risk_flags": ["seafood"],
        "field_confidence": _fc({
            "product_name": 0.97, "brand": 0.98, "ingredients": 0.95, "allergens_stated": 0.94, "net_weight": 0.97,
            "storage_text": 0.92, "shelf_life_days": 0.55, "manufacturer_name": 0.95, "manufacturer_address": 0.9,
            "halal_logo_present": 0.7, "category": 0.93}),
        "unreadable_fields": [],
    }


R2: dict[str, Any] = {
    "certifier_name": "JAKIM",
    "certifier_country": "Malaysia",
    "certificate_number": "DEMO-HS-0001",
    "company_name": "AIDA PREMIUM SAMBAL SDN BHD",
    "product_scope": ["AIDA SAMBAL BILIS (ANCHOVY CHILLI PASTE) 250 G", "AIDA SAMBAL UDANG KERING 250 G"],
    "issue_date": "2026-05-16",
    "expiry_date": "2028-05-15",
    "field_confidence": _fc({"certifier_name": 0.93, "certificate_number": 0.96, "company_name": 0.95,
                             "product_scope": 0.92, "issue_date": 0.9, "expiry_date": 0.91}),
}


# ---- M1: market explanation --------------------------------------------------------------------------------------
NAMES = {"ID": "Indonesia", "SG": "Singapore", "SA": "Saudi Arabia", "AE": "UAE", "BN": "Brunei", "MY": "Malaysia"}


def _usd(v: float | None) -> str:
    if not v:
        return "no import figure"
    return f"USD {v / 1e6:.0f}m of imports" if v >= 1e6 else f"USD {v / 1e3:.0f}k of imports"


def _m1(prompt: str) -> dict[str, Any]:
    rows = _json_after(prompt, "Score table:\n")
    rows = sorted(rows, key=lambda r: -(r.get("score") or 0))
    recs = [r for r in rows if r.get("status") == "recommendable"]
    top = recs[0] if recs else rows[0]
    per_country = []
    for r in rows:
        f = {x["factor"]: x["score"] for x in r.get("factors") or []}
        best = max(f, key=lambda k: f[k] or 0) if f else None
        worst = min(f, key=lambda k: f[k] if f[k] is not None else 101) if f else None
        name = NAMES.get(r["country"], r["country"])
        line = (f"{name} scores {r['score']}, with {_usd(r.get('imports_world_usd'))} in {r.get('data_year') or 'the latest year'}"
                + (f"; strongest on {best} ({f[best]:.0f}), weakest on {worst} ({f[worst]:.0f})." if best else "."))
        if r.get("status") == "comparison_only":
            line += " Shown for comparison only."
        elif r.get("status") == "not_yet_verified":
            line += " Rules not yet verified, so not recommended."
        per_country.append({"country": r["country"], "one_line": line})
    second = next((r for r in recs[1:]), None)
    others = [NAMES.get(r["country"], r["country"]) for r in rows if r.get("status") != "recommendable"]
    summary = (f"{NAMES.get(top['country'], top['country'])} is the strongest market you can act on now, scoring "
               f"{top['score']}" + (f" against {NAMES.get(second['country'], second['country'])}'s {second['score']}."
                                    if second else ".")
               + (f" {', '.join(others)} {'is' if len(others) == 1 else 'are'} shown for comparison, not recommended yet." if others else ""))
    return {"recommended_country": top["country"], "summary": summary, "per_country": per_country}


# ---- M2: buyer shortlist -----------------------------------------------------------------------------------------
def _m2(prompt: str) -> dict[str, Any]:
    cands = _json_after(prompt, "Candidates:\n")
    top = []
    for i, c in enumerate(cands[:3]):
        cats = " and ".join(x.replace("_", " ").replace("sauces condiments", "sauces") for x in (c.get("categories") or [])[:2])
        lead = str(c["evidence_line"]).rstrip(".") if c.get("evidence_line") else f"Imports {cats or 'food'}"
        reason = lead + (f". Based in {c['city']}." if c.get("city") else ".")
        words = reason.split()
        reason = reason if len(words) <= 25 else " ".join(words[:25]) + "…"
        top.append({"buyer_id": c["buyer_id"], "reason": reason,
                    "fit": "high" if i == 0 or c.get("match_strength") == "strong" else "medium"})
    return {"top": top}


# ---- E1: export task list ----------------------------------------------------------------------------------------
# (applies, why, action) per rule_id, written for Aida Sambal Bilis 250 g (sauces, contains anchovy and belacan).
TASKS: dict[str, tuple[bool, str, str]] = {
    "MY-EXPORT-001": (True, "Every export shipment leaving Malaysia is declared to Customs on Form K2.",
                      "Ask your forwarder to file the K2 declaration for each shipment."),
    "MY-EXPORT-002": (True, "Your buyer can pay less duty under ATIGA if each shipment comes with an e-Form D.",
                      "Open an ePCO account and apply for e-Form D per shipment once the cost analysis is approved."),
    "MY-EXPORT-003": (True, "Form D needs an approved cost analysis showing the sambal is Malaysian-made.",
                      "Prepare the cost analysis (BAK 1) for Aida Sambal Bilis 250 g with a Letter of Indemnity."),
    "MY-EXPORT-004": (False, "Only needed if the buyer asks for a non-preferential certificate instead of Form D.",
                      "No action unless the buyer asks for a non-preferential certificate of origin."),
    "MY-EXPORT-005": (True, "Importers often ask for a free sale certificate before registering a new food product.",
                      "Apply to the Kedah state health department for a free sale certificate for this product."),
    "MY-EXPORT-006": (True, "Sambal with anchovy and shrimp paste may need a health certificate if the importer asks.",
                      "Confirm with the importer; if needed, apply for a health certificate per consignment."),
    "MY-EXPORT-007": (True, "Your JAKIM certificate DEMO-HS-0001 covers this product and is valid until 15 May 2028.",
                      "Check the certificate on the MYeHALAL directory and keep a copy with each shipment."),
    "MY-EXPORT-008": (True, "Sambal contains anchovy, an animal-origin ingredient, so the HS code must be checked.",
                      "Check HS 2103 against the Prohibition of Exports Order 2023 before the first shipment."),
    "MY-EXPORT-009": (True, "A MAQIS permit is needed only if the HS code is on the prohibition list.",
                      "If the HS check finds a listing, apply for a MAQIS export permit."),
    "MY-EXPORT-010": (True, "Every shipment needs an invoice, packing list and bill of lading.",
                      "Prepare the invoice and packing list; your forwarder issues the bill of lading."),
    "MY-GRANT-001": (True, "MATRADE can refund part of your export marketing costs.",
                     "Register on madanitrade.com and check the Market Development Grant before trade fairs."),
    # Indonesia
    "ID-IMPORT-001": (True, "Indonesia's BPOM needs an import permit (SKI) for each shipment of processed food.",
                      "Your importer applies for the SKI before the shipment arrives."),
    "ID-IMPORT-002": (True, "The importer must declare every shipment to Indonesian customs to release it.",
                      "Your importer files the PIB declaration on arrival."),
    "ID-IMPORT-003": (True, "Your e-Form D only lowers duty if the importer attaches it to the PIB.",
                      "Send the e-Form D to your importer before the ship arrives."),
    "ID-IMPORT-004": (True, "Anchovy and shrimp paste are animal-origin, so quarantine checks may apply.",
                      "Ask the importer to confirm Barantin quarantine requirements for this sambal."),
    "ID-LABEL-001": (True, "The current label is in English and Malay only; Indonesia requires Bahasa Indonesia.",
                     "Add a Bahasa Indonesia label or sticker with the importer before sale."),
    "ID-LABEL-002-NAME": (True, "The product name is required on the label.",
                          "Keep the product name; add the Bahasa Indonesia name with the new sticker."),
    "ID-LABEL-002-INGR": (True, "The ingredient list is required on the label.",
                          "Keep the ingredient list; translate it on the Bahasa Indonesia sticker."),
    "ID-LABEL-002-NETWT": (True, "Net weight is required on the label.", "No change needed: 250 g is printed."),
    "ID-LABEL-002-IMPORTER": (True, "The Indonesian importer's name and address must appear on the label.",
                              "Your importer adds their name and address on the sticker."),
    "ID-LABEL-002-HALAL": (True, "Indonesia expects its own halal mark; the label shows only a generic halal circle.",
                           "Work with the importer to add the Indonesian halal label after SIHALAL registration."),
    "ID-LABEL-002-PRODCODE": (True, "A production code is required on the label.",
                              "No change needed: batch A2612-03 is printed."),
    "ID-LABEL-002-EXPIRY": (True, "An expiry date is required on the label.",
                            "No change needed: best before 15/06/2027 is printed."),
    "ID-LABEL-002-ML": (True, "A BPOM ML registration number must be printed before sale.",
                        "Your importer registers the product and adds the ML number."),
    "ID-LABEL-002-ORIGIN": (True, "Ingredient origin must be stated on the label.",
                            "Add ingredient origin (e.g. Malaysian anchovies) to the Bahasa Indonesia sticker."),
    "ID-LABEL-003": (True, "Retail jars must already carry the label when they enter Indonesia.",
                     "Apply the Bahasa Indonesia sticker before shipping or at the importer's bonded warehouse."),
    "ID-LABEL-004": (True, "Nutrition information may be required under a new BPOM rule not yet confirmed.",
                     "Keep the nutrition panel; ask the importer to confirm the format."),
    "ID-HALAL-001": (True, "Halal certification becomes mandatory for imported food in Indonesia from October 2028.",
                     "Plan to have the certificate registered in SIHALAL well before October 2028."),
    "ID-HALAL-002": (True, "Your JAKIM certificate must be registered in SIHALAL by the importer.",
                     "Send the importer your JAKIM certificate and a signed appointment agreement."),
    "ID-HALAL-003": (False, "This rule covers non-halal products; Aida Sambal Bilis is JAKIM-certified halal.",
                     "No action needed."),
    "ID-HALAL-004": (True, "JAKIM is recognised by Indonesia's BPJPH, so your certificate can be accepted.",
                     "No action: mention this recognition to the importer."),
    "ID-FOOD-001": (True, "Every imported processed food needs a BPOM ML registration through the importer.",
                    "Give the importer your GMP/HACCP and free sale certificate so they can register."),
    "ID-FOOD-002": (True, "BPOM registration takes about 5–18 weeks.",
                    "Start registration early and plan the first shipment around it."),
    "ID-TRADE-001": (True, "Your importer needs an API-U/NIB import licence for food.",
                     "Confirm the importer holds an API-U licence before signing."),
    # Singapore
    "SG-HALAL-001": (True, "JAKIM is on the MUIS recognised list, so your halal certificate is accepted.",
                     "No action: share your JAKIM certificate with the importer."),
    "SG-IMPORT-001": (True, "The Singapore importer needs SFA registration and a permit for each consignment.",
                      "Confirm your importer is SFA-registered and applies for the permit."),
    "SG-IMPORT-002": (True, "The sambal contains fish (anchovy), which may need an extra permit or health certificate.",
                      "Ask the importer whether SFA needs a health certificate for fish-based sauces."),
    "SG-IMPORT-003": (True, "Some foods from Malaysia must meet SFA's specific import conditions.",
                      "Ask the importer to check SFA's conditions for this sauce."),
    "SG-LABEL-001-LANG": (True, "Label text must be in English.", "No change needed: the label is in English."),
    "SG-LABEL-001-NAME": (True, "The product name is required on the label.", "No change needed."),
    "SG-LABEL-001-INGR": (True, "Ingredients and allergens are required on the label.",
                          "No change needed: fish and crustacean are declared."),
    "SG-LABEL-001-NETQTY": (True, "Net quantity is required on the label.", "No change needed: 250 g is printed."),
    "SG-LABEL-001-IMPORTER": (True, "The Singapore importer's name and address must be on the label.",
                              "Your importer adds a sticker with their name and address."),
    "SG-LABEL-001-ORIGIN": (True, "Country of origin is required on the label.",
                            "No change needed: Malaysia is printed with the manufacturer address."),
    "SG-LABEL-001-DIRECTIONS": (True, "Directions for use or storage are required on the label.",
                                "No change needed: storage instructions are printed."),
    "SG-LABEL-002": (True, "A lot ID is mandatory from 30 Jan 2026.", "No change needed: batch A2612-03 is printed."),
    "SG-TARIFF-001": (True, "Food is not dutiable in Singapore; only GST applies.",
                      "Tell the importer to budget for GST only."),
}

SUMMARIES = {
    "ID": ("Indonesia needs the most work: the label needs a Bahasa Indonesia sticker, a BPOM ML number and the "
           "importer's details, all done with your importer. Your JAKIM certificate is recognised by BPJPH. Start BPOM "
           "registration early, as it can take 5–18 weeks."),
    "SG": ("Singapore is close to ready: your label already has English text, allergens, net quantity and a lot ID. "
           "Your importer needs SFA registration, a permit per consignment and a sticker with their address. "
           "JAKIM is recognised by MUIS."),
}


def _e1(prompt: str) -> dict[str, Any]:
    dest = re.search(r"Destination: (\w+)", prompt)
    dest = dest.group(1) if dest else ""
    cards = _json_after(prompt, "Requirement cards:\n")
    tasks = []
    for c in cards:
        applies, why, action = TASKS.get(c["rule_id"], (True, c["requirement"], "Check this requirement with your "
                                                                                 "importer or forwarder."))
        tasks.append({"rule_id": c["rule_id"], "applies": applies, "why": why, "action": action,
                      "who_acts": c.get("who_acts") or "exporter",
                      "documents_needed": list(c.get("documents_needed") or []) if applies else []})
    return {"tasks": tasks, "summary": SUMMARIES.get(dest, "Here is the checklist for this destination, "
                                                           "built from the sourced requirement cards.")}


# ---- E2: label gap -----------------------------------------------------------------------------------------------
# Boxes are (photo, [ymin, xmin, ymax, xmax] scaled 0–1000). Photos: 0 front, 1 back, 2 side 1, 3 side 2.
BOX_NAME = (0, [636, 395, 732, 605])
BOX_NETWT = (0, [694, 262, 724, 357])
BOX_INGR = (1, [462, 272, 580, 658])
BOX_INGR_ALLERGENS = (1, [462, 272, 601, 658])
BOX_MAKER = (2, [465, 366, 594, 538])
BOX_EXPIRY = (3, [470, 368, 513, 484])
BOX_BATCH = (3, [517, 368, 560, 461])
BOX_STORAGE = (3, [577, 368, 723, 560])

# label_element -> (present, evidence_text, box, note)
LABEL: dict[str, tuple[str, str | None, tuple[int, list[int]] | None, str]] = {
    "bahasa_indonesia_text": ("no", None, None, "Label is in English and Malay only; add Bahasa Indonesia text."),
    "product_name": ("yes", "Aida Sambal Bilis – Anchovy Chilli Paste", BOX_NAME, "Printed on the front."),
    "ingredients": ("yes", "Ingredients: Dried chilli (35%), anchovies (20%), shallots, garlic, palm oil, sugar, "
                           "tamarind, salt, belacan (shrimp paste)", BOX_INGR, "Full list on the back panel."),
    "net_weight": ("yes", "Net wt. 250 g", BOX_NETWT, "Printed on the front."),
    "importer_name_address": ("no", None, None, "No Indonesian importer named; the importer adds this."),
    "halal_mark": ("no", None, None, "Only a generic HALAL circle; no Indonesian halal label."),
    "production_code": ("yes", "Batch: A2612-03", BOX_BATCH, "Printed on the side panel."),
    "expiry_date": ("yes", "Best before: 15/06/2027", BOX_EXPIRY, "Printed on the side panel."),
    "bpom_ml_number": ("no", None, None, "No BPOM ML number; the importer adds it after registration."),
    "ingredient_origin": ("no", None, None, "Origin of ingredients is not stated."),
    # Singapore
    "english_text": ("yes", "Anchovy Chilli Paste", BOX_NAME, "Label text is in English."),
    "ingredients_allergens": ("yes", "Contains fish and crustacean.", BOX_INGR_ALLERGENS,
                              "Ingredients on the back; allergens declared."),
    "net_quantity": ("yes", "Net wt. 250 g", BOX_NETWT, "Printed on the front."),
    "local_importer_name_address": ("no", None, None, "No Singapore importer named; the importer adds this."),
    "country_of_origin": ("yes", "Sungai Petani, Kedah, Malaysia", BOX_MAKER, "Shown in the manufacturer address."),
    "directions_for_use": ("yes", "Store in a cool, dry place. Refrigerate after opening.", BOX_STORAGE,
                           "Storage instructions on the side panel."),
    "lot_id": ("yes", "Batch: A2612-03", BOX_BATCH, "Printed on the side panel."),
}


def _e2(prompt: str) -> dict[str, Any]:
    wanted = _json_after(prompt, "Required label elements:\n")
    out = []
    for w in wanted:
        present, evidence, box, note = LABEL.get(w["label_element"], ("unclear", None, None, "Could not confirm on the photos."))
        box = box if present == "yes" else None
        out.append({"label_element": w["label_element"], "rule_id": w["rule_id"], "present": present,
                    "evidence_text": evidence, "box_2d": box[1] if box else None, "image": box[0] if box else None,
                    "who_fixes": "importer" if w.get("who_acts") == "importer" else "exporter", "note": note})
    return {"elements": out}


# ---- L1: scheduling ----------------------------------------------------------------------------------------------
REASON_MS = {
    "not_ready": "barang anda belum siap sebelum tarikh tutup",
    "cert_expires_before_arrival": "sijil halal anda tamat sebelum kapal tiba",
    "short_shelf_life": "jangka hayat produk kurang daripada 60 hari semasa tiba",
    "misses_importer_deadline": "kapal ini tiba selepas tarikh akhir pengimport anda",
    "overflow": "kontena sudah penuh",
}


def _d(iso: str) -> str:
    return date.fromisoformat(iso).strftime("%-d %b")


def _l1(prompt: str) -> dict[str, Any]:
    user_m = re.search(r"Current user sme_id: (\S+)", prompt)
    user_id = user_m.group(1) if user_m else None
    members = _json_after(prompt, "Members:\n", "\n\nOptions table")
    options = _json_after(prompt, "Options table (computed by code):\n")
    misses = lambda o: any(e["reason"] == "misses_importer_deadline" for e in o["excluded"])  # noqa: E731
    pool = [o for o in options if not misses(o)] or options
    chosen = sorted(pool, key=lambda o: (-o["utilisation"], o["eta"]))[0]
    loaded_on = {o["sailing_id"]: {e["sme_id"] for e in o["loaded"]} for o in options}
    by_eta = sorted(options, key=lambda o: o["eta"])
    names = {m["sme_id"]: m["name"] for m in members}

    assignments, messages = [], []
    for m in members:
        sid = m["sme_id"]
        if sid in loaded_on[chosen["sailing_id"]]:
            assignments.append({"sme_id": sid, "sailing_id": chosen["sailing_id"],
                                "note": f"Loads {m['pallets']} pallet(s) on the {_d(chosen['etd'])} sailing."})
            continue
        alt = next((o for o in by_eta if sid in loaded_on[o["sailing_id"]]), None)
        why = next((e["reason"] for e in chosen["excluded"] if e["sme_id"] == sid), "overflow")
        if alt:
            assignments.append({"sme_id": sid, "sailing_id": alt["sailing_id"],
                                "note": f"Moved to the {_d(alt['etd'])} sailing: excluded from {_d(chosen['etd'])}."})
            body = (f"Salam {names[sid]},\n\nKapal {_d(chosen['etd'])} tidak sesuai kerana {REASON_MS.get(why, why)}. "
                    f"Kami cadangkan anda dipindahkan ke kapal {_d(alt['etd'])} (tiba {_d(alt['eta'])}). "
                    f"Sila sahkan jika ini sesuai.\n\nTerima kasih,\nHalalShip")
            subject = f"Pertukaran kapal: {_d(alt['etd'])}"
        else:
            assignments.append({"sme_id": sid, "sailing_id": None,
                                "note": "No upcoming sailing works yet; action needed first."})
            body = (f"Salam {names[sid]},\n\nBuat masa ini tiada kapal yang sesuai kerana {REASON_MS.get(why, why)}. "
                    f"Sila kemas kini maklumat anda dan kami akan cari slot seterusnya.\n\nTerima kasih,\nHalalShip")
            subject = "Tindakan diperlukan untuk penghantaran anda"
        messages.append({"sme_id": sid, "language": "ms", "subject": subject, "body": body})

    pct = round(chosen["utilisation"] * 100)
    cpp = chosen.get("cost_per_pallet_usd")
    rationale = (f"The {_d(chosen['etd'])} sailing (arrives {_d(chosen['eta'])}) is the fullest one that misses no "
                 f"importer deadline: {chosen['pallets_loaded']} of {chosen['capacity_pallets']} pallets ({pct}%)"
                 + (f", about USD {cpp:.0f} per pallet" if cpp else "")
                 + ". Everyone who can load goes together to keep each exporter's cost down.")
    tradeoffs = []
    for o in by_eta:
        if o["sailing_id"] == chosen["sailing_id"]:
            continue
        o_cpp = o.get("cost_per_pallet_usd")
        late = sum(1 for e in o["excluded"] if e["reason"] == "misses_importer_deadline")
        tradeoffs.append(f"{_d(o['etd'])} sailing: {o['pallets_loaded']} pallets ({round(o['utilisation'] * 100)}%)"
                         + (f", USD {o_cpp:.0f} per pallet" if o_cpp else "")
                         + (f", but {late} exporter(s) would miss their importer deadline." if late else
                            f", {len(o['excluded'])} exporter(s) left out." if o["excluded"] else "."))
        if len(tradeoffs) == 2:
            break
    you = next((c for c in chosen.get("cost_per_sme") or [] if c["sme_id"] == user_id), None)
    if you and you.get("pooled_usd") and you.get("alone_lcl_usd"):
        tradeoffs.append(f"Your share: USD {you['pooled_usd']:.0f} pooled, vs USD {you['alone_lcl_usd']:.0f} as LCL "
                         f"or USD {you['alone_own_20ft_usd']:.0f} for your own 20ft container.")
    return {"recommended_sailing_id": chosen["sailing_id"], "assignments": assignments, "rationale": rationale,
            "tradeoffs": tradeoffs[:3], "messages": messages}


# ---- Entry point -------------------------------------------------------------------------------------------------
_BUILDERS = {"R1": lambda p: _r1(), "R2": lambda p: R2, "M1": _m1, "M2": _m2, "E1": _e1, "E2": _e2, "L1": _l1}


def fixture(call_type: str, prompt: str) -> dict[str, Any] | None:
    """The hardcoded output for this call, or None (then the caller falls back to a stored or live result)."""
    build = _BUILDERS.get(call_type)
    if build is None:
        return None
    try:
        return build(prompt)
    except Exception:  # an unexpected prompt shape must not break the demo; fall back instead
        import logging

        logging.getLogger("halalship.ai").exception("demo fixture %s failed; falling back", call_type)
        return None
