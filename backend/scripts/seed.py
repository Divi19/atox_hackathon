"""Seed script (PRD sections 6, 9.3, 10).

    cd backend && python -m scripts.seed              # demo pool only: sailings, pools, simulated pool SMEs
    cd backend && python -m scripts.seed --with-reference  # also rule_cards + buyers (fresh project only)
    cd backend && python -m scripts.seed --files-only # only (re)write the generated /data files

- data/rule_cards.json, demo_pool.json, sailings.json are generated from the PRD tables if missing.
  The knowledge-base owner's rule_cards.json replaces the generated one; keep the same rule_ids.
- data/buyers.json and data/comtrade_cache.json come from the research teammate. Until they are in
  /data, the clearly-labelled *.sample.json stubs are used so the app runs.
- Pool and sailing dates are offsets from demo day D (today, or env DEMO_DAY=YYYY-MM-DD), so the
  S1/S2/S3 picture always holds on the day you seed.
"""
from __future__ import annotations

import json
import os
import sys
from datetime import date, timedelta
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import DATA_DIR  # noqa: E402

REVIEWED = "2026-12-05"
BPOM_20_2021 = "https://pasal.id/peraturan/perban/peraturan-bpom-no-20-tahun-2021"
BPOM_31_2018 = "https://pasal.id/peraturan/perban/peraturan-bpom-no-31-tahun-2018"
SFA_LABEL = "https://www.sfa.gov.sg/docs/default-source/food-manufacturing-and-storage/a-guide-to-food-labelling-and-advertisements.pdf"

# Fixed ids so re-seeding replaces the demo pool instead of duplicating it.
POOL_AMBIENT_ID = "00000000-0000-4000-8000-000000000001"
POOL_FROZEN_ID = "00000000-0000-4000-8000-000000000002"
POOL_SG_ID = "00000000-0000-4000-8000-000000000003"
PORT_FROM = "Port Klang"
PORT_JAKARTA = "Jakarta (Tanjung Priok)"
PORT_SINGAPORE = "Singapore"


def card(rule_id, country, topic, requirement, who_acts, status="VERIFIED", side="import", **kw) -> dict[str, Any]:
    return {
        "rule_id": rule_id, "side": side, "country": country, "topic": topic, "requirement": requirement,
        "applies_to": kw.get("applies_to", ["all_food"]), "flags_required": kw.get("flags_required", []),
        "who_acts": who_acts, "documents_needed": kw.get("documents_needed", []),
        "evidence_key": kw.get("evidence_key"), "label_element": kw.get("label_element"),
        "authority": kw.get("authority"), "source_url": kw.get("source_url"),
        "source_clause": kw.get("source_clause"), "effective_from": kw.get("effective_from"),
        "last_reviewed": REVIEWED, "status": status,
    }


def build_rule_cards() -> list[dict[str, Any]]:
    """Seed cards exactly as listed in PRD section 10. No other cards are invented."""
    c: list[dict[str, Any]] = []
    c.append(card("ID-LABEL-001", "ID", "label_language",
                  "Label information must be written in Bahasa Indonesia; other languages allowed only in addition.",
                  "both", evidence_key="label_lang:id", label_element="bahasa_indonesia_text", authority="BPOM",
                  source_url=BPOM_31_2018, source_clause="PerBPOM 31/2018 Art. 7(1)", effective_from="2018-10-19"))
    id_elements = [
        ("NAME", "product_name", "Product name", "both"),
        ("INGR", "ingredients", "List of ingredients", "both"),
        ("NETWT", "net_weight", "Net weight or net content", "both"),
        ("IMPORTER", "importer_name_address", "Name and address of the importer", "importer"),
        ("HALAL", "halal_mark", "Halal mark", "both"),
        ("PRODCODE", "production_code", "Production code", "both"),
        ("EXPIRY", "expiry_date", "Expiry date", "both"),
        ("ML", "bpom_ml_number", "BPOM distribution permit number (ML)", "importer"),
        ("ORIGIN", "ingredient_origin", "Origin of certain ingredients", "both"),
    ]
    for suffix, element, text, who in id_elements:
        c.append(card(f"ID-LABEL-002-{suffix}", "ID", "label_content",
                      f"Minimum label content: {text} must appear on the label.", who,
                      label_element=element, authority="BPOM", source_url=BPOM_20_2021,
                      source_clause="PerBPOM 31/2018 Art. 5(1) as amended by PerBPOM 20/2021 (6/2024 amendment not checked)"))
    c.append(card("ID-LABEL-003", "ID", "label_on_entry",
                  "Imported retail-packed processed food must carry the label when it enters Indonesia.",
                  "importer", authority="BPOM", source_url=BPOM_31_2018, source_clause="PerBPOM 31/2018 Art. 2(2)"))
    c.append(card("ID-HALAL-001", "ID", "halal_mandate",
                  "Halal certification becomes mandatory for imported food and beverages from October 2028 (PP 40/2026).",
                  "importer", authority="BPJPH",
                  source_url="https://bpjph.halal.go.id/read/penyesuaian-penahapan-kewajiban-sertifikasi-halal-diatur-dalam-pp-40-tahun-2026-begini-rinciannya",
                  source_clause="PP 40/2026"))
    c.append(card("ID-HALAL-002", "ID", "halal_registration",
                  "The foreign halal certificate must be registered in SIHALAL by the Indonesian importer; the exporter supplies the documents.",
                  "importer", authority="BPJPH",
                  documents_needed=["Appointment agreement (exporter–importer)", "Importer NIB",
                                    "Legalised halal certificate", "List of HS codes"],
                  source_url="https://bpjph.halal.go.id/detail/kabar-baik-registrasi-sertifikat-halal-luar-negeri-dibuka-di-menu-sihalal/",
                  source_clause="BPJPH SIHALAL foreign certificate registration"))
    c.append(card("ID-HALAL-003", "ID", "non_halal",
                  "Non-halal products may be imported if clearly labelled 'not halal'.", "both", authority="BPJPH",
                  source_url="https://bpjph.halal.go.id/read/penegasan-bpjph-di-sidang-wto-dari-produk-nonhalal-dapat-diimpor-hingga-skema-registrasi-halal-luar-negeri",
                  source_clause="BPJPH statement at WTO"))
    c.append(card("ID-HALAL-004", "ID", "halal_recognition",
                  "JAKIM is a BPJPH-recognised foreign halal body for food and beverages (valid to 8 Jun 2029).",
                  "authority", evidence_key="halal_cert_valid", authority="BPJPH",
                  source_url="https://bpjph.halal.go.id/cari/lembaga-halal-luar-negeri?negara=Malaysia",
                  source_clause="BPJPH list of recognised foreign halal bodies (LHLN)"))
    c.append(card("ID-FOOD-001", "ID", "food_registration",
                  "Processed food needs BPOM ML registration through the importer's account; registration is valid for 5 years.",
                  "importer", label_element="bpom_ml_number", authority="BPOM",
                  documents_needed=["Importer NIB", "Importer NPWP", "Legalised letter of authorisation (LoA)",
                                    "GMP/HACCP certificate", "Health certificate or free-sale certificate"],
                  source_url="https://registrasipangan.pom.go.id/layanan", source_clause="BPOM food registration services"))
    c.append(card("ID-FOOD-002", "ID", "food_registration_time",
                  "BPOM registration processing takes about 5–18 weeks.", "importer", status="UNVERIFIED",
                  authority="BPOM", source_clause="commercial source"))
    c.append(card("ID-TRADE-001", "ID", "importer_licence",
                  "The importer needs an API/NIB import identity; food and beverages go through API-U.", "importer",
                  status="UNVERIFIED", authority="Ministry of Trade",
                  source_url="https://www.peraturan.go.id/files/permendag-no-23-tahun-2025.pdf",
                  source_clause="Permendag 23/2025"))
    c.append(card("SG-HALAL-001", "SG", "halal_recognition",
                  "JAKIM is on the MUIS list of recognised foreign halal certification bodies.", "authority",
                  evidence_key="halal_cert_valid", authority="MUIS", source_url="https://halal.muis.gov.sg/fhcb",
                  source_clause="MUIS FHCB list"))
    c.append(card("SG-IMPORT-001", "SG", "importer_registration",
                  "The importer needs SFA registration and a UEN activated with Customs, plus an import permit for each consignment.",
                  "importer", authority="SFA",
                  source_url="https://www.sfa.gov.sg/food-import-export/commercial-imports/what-you-need-to-know-for-import-of-food",
                  source_clause="SFA: what you need to know for import of food"))
    c.append(card("SG-IMPORT-002", "SG", "specific_products",
                  "Meat, fish, eggs and some dairy need an extra licence, permit or health certificate.", "both",
                  flags_required=["meat", "seafood", "dairy"], authority="SFA",
                  source_url="https://www.sfa.gov.sg/docs/default-source/tools-and-resources/import-requirements-of-specific-food-products.pdf",
                  source_clause="SFA import requirements of specific food products"))
    sg_elements = [
        ("LANG", "english_text", "Label information in English", "both", "label_lang:en"),
        ("NAME", "product_name", "Product name", "both", None),
        ("INGR", "ingredients_allergens", "Ingredients, including allergens", "both", None),
        ("NETQTY", "net_quantity", "Net quantity", "both", None),
        ("IMPORTER", "local_importer_name_address", "Name and address of the local importer or distributor", "importer", None),
        ("ORIGIN", "country_of_origin", "Country of origin", "both", None),
        ("DIRECTIONS", "directions_for_use", "Directions for use (where needed)", "both", None),
    ]
    for suffix, element, text, who, ev in sg_elements:
        c.append(card(f"SG-LABEL-001-{suffix}", "SG", "label_content", f"English label: {text} must appear on the label.",
                      who, evidence_key=ev, label_element=element, authority="SFA", source_url=SFA_LABEL,
                      source_clause="SFA guide to food labelling and advertisements"))
    c.append(card("SG-LABEL-002", "SG", "lot_id", "A lot identification (lot number) is mandatory on the label from 30 Jan 2026.",
                  "exporter", label_element="lot_id", authority="SFA", source_url=SFA_LABEL,
                  source_clause="SFA labelling guide (rev. 28 Nov 2025)", effective_from="2026-01-30"))
    c.append(card("SG-TARIFF-001", "SG", "tariff", "Food is not on Singapore's dutiable goods list; GST applies.", "importer",
                  authority="Singapore Customs",
                  source_url="https://www.customs.gov.sg/doing-business/valuation-duties-and-fees/duties-and-dutiable-goods/list-of-dutiable-goods/",
                  source_clause="List of dutiable goods"))
    c.append(card("BN-FOOD-001", "BN", "food_registration",
                  "Processed food needs BDFA registration (PFIR) before clearance; a hygiene document is required.",
                  "importer", authority="BDFA", documents_needed=["Hygiene document"],
                  source_url="https://bdfa.gov.bn/?p=575", source_clause="BDFA PFIR"))
    c.append(card("BN-HALAL-001", "BN", "halal_recognition", "Is JAKIM accepted for processed food in Brunei? (not verified)",
                  "authority", status="UNVERIFIED"))
    c.append(card("SA-HALAL-001", "SA", "halal_recognition",
                  "SFDA and JAKIM signed an MoC on mutual recognition of halal certificates (28 May 2023).", "authority",
                  evidence_key="halal_cert_valid", authority="SFDA",
                  source_url="https://www.sfda.gov.sa/en/news/saudi-arabia-malaysia-sign-moc-mutual-recognition-halal-certificates",
                  source_clause="SFDA–JAKIM MoC, 28 May 2023"))
    c.append(card("AE-HALAL-001", "AE", "halal_recognition", "Is JAKIM on the MoIAT registered halal body list? (not verified)",
                  "authority", status="UNVERIFIED", authority="MoIAT",
                  source_url="https://www.moiat.gov.ae/en/programs/halal/registered-halal-certification-bodies"))
    # Malaysia export side: only the card the PRD states (P3: the knowledge-base owner adds the rest).
    c.append(card("MY-GRANT-001", "MY", "grant",
                  "MATRADE Market Development Grant: up to RM300k lifetime per SME, applied for via madanitrade.com. Check eligibility before claiming.",
                  "exporter", side="export", authority="MATRADE",
                  source_url="https://www.matrade.gov.my/en/export-to-the-world/step-6-financial-assistance/market-development-grant-mdg",
                  source_clause="MATRADE MDG page"))
    return c


# PRD 9.3 demo pool (all SIMULATED). Offsets are days from demo day D.
DEMO_POOL = [
    {"sme_id": "00000000-0000-4000-8000-0000000000a1", "sme": "Mak Teh Biscuits", "product": "Biscuits", "category": "biscuits_bakery",
     "pallets": 3, "ready": 3, "storage": "ambient", "cert_expiry": 300, "shelf_life_days": 270, "importer_deadline": None, "state": "Johor"},
    {"sme_id": "00000000-0000-4000-8000-0000000000a2", "sme": "Kopi Warisan Ipoh", "product": "Coffee mix", "category": "coffee_tea_mixes",
     "pallets": 2, "ready": 4, "storage": "ambient", "cert_expiry": 200, "shelf_life_days": 365, "importer_deadline": None, "state": "Perak"},
    {"sme_id": "00000000-0000-4000-8000-0000000000a3", "sme": "Rempah Tok Wan", "product": "Spice paste", "category": "sauces_condiments",
     "pallets": 2, "ready": 8, "storage": "ambient", "cert_expiry": 12, "shelf_life_days": 180, "importer_deadline": None, "state": "Kelantan"},
    {"sme_id": "00000000-0000-4000-8000-0000000000a4", "sme": "Kerepek Pak Abu", "product": "Snacks", "category": "snacks",
     "pallets": 1, "ready": 9, "storage": "ambient", "cert_expiry": 250, "shelf_life_days": 120, "importer_deadline": 16, "state": "Perlis"},
    {"sme_id": "00000000-0000-4000-8000-0000000000a5", "sme": "Mee Kuning Seri", "product": "Noodles", "category": "noodles",
     "pallets": 2, "ready": 12, "storage": "ambient", "cert_expiry": 400, "shelf_life_days": 180, "importer_deadline": None, "state": "Selangor"},
    {"sme_id": "00000000-0000-4000-8000-0000000000a6", "sme": "Kuih Beku Delima", "product": "Frozen kuih", "category": "food_preparations",
     "pallets": 2, "ready": 5, "storage": "frozen", "cert_expiry": 300, "shelf_life_days": 180, "importer_deadline": None, "state": "Melaka"},
]

# Singapore ambient pool (SIMULATED): shorter voyage, its own sailings and exporters.
SG_POOL = [
    {"sme_id": "00000000-0000-4000-8000-0000000000a7", "sme": "Dodol Mak Siti", "product": "Dodol", "category": "snacks",
     "pallets": 4, "ready": 2, "storage": "ambient", "cert_expiry": 320, "shelf_life_days": 240, "importer_deadline": None, "state": "Melaka"},
    {"sme_id": "00000000-0000-4000-8000-0000000000a8", "sme": "Teh Tarik Cameron", "product": "Tea mix", "category": "coffee_tea_mixes",
     "pallets": 3, "ready": 3, "storage": "ambient", "cert_expiry": 210, "shelf_life_days": 365, "importer_deadline": 8, "state": "Pahang"},
    {"sme_id": "00000000-0000-4000-8000-0000000000a9", "sme": "Serunding Kak Nah", "product": "Meat floss", "category": "food_preparations",
     "pallets": 2, "ready": 7, "storage": "ambient", "cert_expiry": 9, "shelf_life_days": 150, "importer_deadline": None, "state": "Terengganu"},
]
SG_SAILINGS = [
    {"id": "SG1", "cutoff": 3, "etd": 5, "eta": 6},
    {"id": "SG2", "cutoff": 9, "etd": 11, "eta": 12},
    {"id": "SG3", "cutoff": 15, "etd": 17, "eta": 18},
]

SAILINGS = [
    {"id": "S1", "cutoff": 4, "etd": 6, "eta": 9},
    {"id": "S2", "cutoff": 10, "etd": 12, "eta": 15},
    {"id": "S3", "cutoff": 16, "etd": 18, "eta": 21},
]


def write_generated_files(force: bool = False) -> None:
    DATA_DIR.mkdir(exist_ok=True)
    files = {
        "rule_cards.json": build_rule_cards(),
        "demo_pool.json": {"note": "SIMULATED demo pool (PRD 9.3). Day offsets from demo day D.", "members": DEMO_POOL},
        "sailings.json": {"note": "SIMULATED sailings (PRD 9.3). Day offsets from demo day D.",
                          "port_from": "Port Klang (Westports)", "port_to": PORT_JAKARTA, "container": "20ft",
                          "capacity_pallets": 10, "storage": "ambient", "sailings": SAILINGS},
    }
    for name, content in files.items():
        p = DATA_DIR / name
        if force or not p.exists():
            p.write_text(json.dumps(content, indent=2, ensure_ascii=False) + "\n")


def load_json(name: str) -> Any:
    """Real file if present, else the *.sample.json stub."""
    p = DATA_DIR / name
    if not p.exists():
        p = DATA_DIR / name.replace(".json", ".sample.json")
    return json.loads(p.read_text())


def demo_day() -> date:
    d = os.environ.get("DEMO_DAY")
    return date.fromisoformat(d) if d else date.today()


RULE_CARD_COLS = ["rule_id", "side", "country", "topic", "requirement", "applies_to", "flags_required", "who_acts",
                  "documents_needed", "evidence_key", "label_element", "authority", "source_url", "source_clause",
                  "effective_from", "last_reviewed", "status"]
BUYER_COLS = ["buyer_id", "company", "country", "city", "categories", "hs4", "min_order_pallets", "accepted_certifiers",
              "language", "contact_name", "email", "public_contact", "evidence", "status", "is_simulated",
              "evidence_type", "match_strength"]


def buyer_row(b: dict[str, Any]) -> dict[str, Any]:
    """buyers.json record → buyers table row (evidence_type / match_strength are columns in the live project)."""
    row = {k: b.get(k) for k in BUYER_COLS}
    row["is_simulated"] = bool(b.get("is_simulated", False))
    return row


def seed_reference(store) -> tuple[int, int]:
    """rule_cards + buyers. The live Supabase project already has these loaded by the team: don't re-run there."""
    cards = load_json("rule_cards.json")
    store.upsert_many("rule_cards", [{k: c.get(k) for k in RULE_CARD_COLS} for c in cards])
    buyers = load_json("buyers.json")
    buyers = buyers["buyers"] if isinstance(buyers, dict) else buyers
    store.upsert_many("buyers", [buyer_row(b) for b in buyers])
    return len(cards), len(buyers)


def seed_store(store, quiet: bool = False, reference: bool = True) -> None:
    write_generated_files()
    D = demo_day()
    off = lambda n: (D + timedelta(days=n)).isoformat()  # noqa: E731

    if reference:
        seed_reference(store)

    sail = load_json("sailings.json")
    store.upsert_many("sailings", [{
        "id": s["id"], "port_from": PORT_FROM, "port_to": PORT_JAKARTA,
        "cutoff_date": off(s["cutoff"]), "etd": off(s["etd"]), "eta": off(s["eta"]),
        "container": sail.get("container", "20ft"), "capacity_pallets": sail.get("capacity_pallets", 10),
        "storage": sail.get("storage", "ambient"), "is_simulated": True,
    } for s in sail["sailings"]])
    store.upsert_many("sailings", [{
        "id": s["id"], "port_from": PORT_FROM, "port_to": PORT_SINGAPORE,
        "cutoff_date": off(s["cutoff"]), "etd": off(s["etd"]), "eta": off(s["eta"]),
        "container": "20ft", "capacity_pallets": 10, "storage": "ambient", "is_simulated": True,
    } for s in SG_SAILINGS])

    # Reset the demo pools (also drops a live user's earlier join) and rebuild them.
    for pid in (POOL_AMBIENT_ID, POOL_FROZEN_ID, POOL_SG_ID):
        store.delete("schedule_runs", {"pool_id": pid})
        store.delete("pool_members", {"pool_id": pid})
    store.upsert_many("pools", [
        {"id": POOL_AMBIENT_ID, "port_from": PORT_FROM, "port_to": PORT_JAKARTA, "storage": "ambient",
         "container": "20ft", "capacity_pallets": 10, "chosen_sailing_id": None, "is_simulated": True},
        {"id": POOL_FROZEN_ID, "port_from": PORT_FROM, "port_to": PORT_JAKARTA, "storage": "frozen",
         "container": "20ft", "capacity_pallets": 10, "chosen_sailing_id": None, "is_simulated": True},
        {"id": POOL_SG_ID, "port_from": PORT_FROM, "port_to": PORT_SINGAPORE, "storage": "ambient",
         "container": "20ft", "capacity_pallets": 10, "chosen_sailing_id": None, "is_simulated": True},
    ])
    members = load_json("demo_pool.json")["members"] + [{**m, "pool": POOL_SG_ID} for m in SG_POOL]
    store.upsert_many("smes", [{"id": m["sme_id"], "name": m["sme"], "state": m["state"], "is_simulated": True}
                               for m in members])
    product_ids = {m["sme_id"]: m["sme_id"].replace("-0000000000a", "-0000000000b") for m in members}
    store.upsert_many("products", [{"id": product_ids[m["sme_id"]], "sme_id": m["sme_id"], "name": m["product"],
                                    "category": m["category"], "storage_class": m["storage"],
                                    "shelf_life_days": m["shelf_life_days"], "cert_certifier": "JAKIM",
                                    "cert_expiry": off(m["cert_expiry"])} for m in members])
    store.insert_many("pool_members", [{
        "pool_id": m.get("pool") or (POOL_FROZEN_ID if m["storage"] != "ambient" else POOL_AMBIENT_ID),
        "sme_id": m["sme_id"], "product_id": product_ids[m["sme_id"]], "pallets": m["pallets"],
        "pickup_state": m["state"], "ready_date": off(m["ready"]), "storage": m["storage"],
        "cert_expiry": off(m["cert_expiry"]), "shelf_life_days": m["shelf_life_days"],
        "importer_deadline": off(m["importer_deadline"]) if m["importer_deadline"] is not None else None,
        "is_simulated": True,
    } for m in members])
    if not quiet:
        ref = "rule cards + buyers, " if reference else ""
        print(f"Seeded {ref}{len(sail['sailings']) + len(SG_SAILINGS)} sailings and {len(members)} simulated pool SMEs (D = {D}).")


def main() -> None:
    if "--files-only" in sys.argv:
        write_generated_files(force="--force" in sys.argv)
        print(f"Wrote generated files to {DATA_DIR}")
        return
    from app.config import get_settings
    from app.db import SupabaseStore

    s = get_settings()
    if not s.use_supabase:
        sys.exit("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set in backend/.env. "
                 "Without them the backend seeds an in-memory store automatically on startup.")
    # Default: only the SIMULATED demo pool (sailings, pools, pool SMEs), with dates relative to today.
    # rule_cards and buyers are owned by the team in Supabase; load them only into a fresh project.
    seed_store(SupabaseStore(s.supabase_url, s.supabase_service_role_key), reference="--with-reference" in sys.argv)


if __name__ == "__main__":
    main()
