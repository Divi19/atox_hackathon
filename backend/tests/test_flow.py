"""End-to-end API flow with Gemini and email stubbed (memory store, no network)."""
import io
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.ai import schemas
from app.db import MemoryStore, set_store
from scripts.seed import seed_store

TODAY = date.today()


def fake_output(call_type, schema, prompt):
    if call_type == "R1":
        return schemas.LabelExtraction(
            product_name="Sambal Premium", brand="Aida", ingredients=["cili", "bawang", "garam"], allergens_stated=[],
            net_weight="250g", storage_text="Simpan di tempat sejuk dan kering", storage_class="ambient",
            shelf_life_text="12 bulan", shelf_life_days=360, manufacturer_name="Aida Premium Sambal Enterprise",
            manufacturer_address="Alor Setar, Kedah", label_languages=["ms", "en"], halal_logo_present=True,
            claims=[], category="sauces_condiments", risk_flags=[],
            field_confidence=[{"field": "net_weight", "confidence": 0.5}], unreadable_fields=[])
    if call_type == "R2":
        return schemas.CertificateExtraction(
            certifier_name="JAKIM", certifier_country="Malaysia", certificate_number=None,
            company_name="Aida Premium Sambal Enterprise", product_scope=["Sambal"], issue_date=None,
            expiry_date=(TODAY + timedelta(days=365)).isoformat(), field_confidence=[])
    if call_type == "E1":
        import re
        ids = re.findall(r'"rule_id": "([A-Z0-9-]+)"', prompt)
        return schemas.ExportTaskList(tasks=[schemas.TaskItem(rule_id=i, applies=True, why="w", action="a",
                                                              who_acts="both", documents_needed=[]) for i in ids]
                                      + [schemas.TaskItem(rule_id="FAKE-1", applies=True, why="", action="",
                                                          who_acts="both", documents_needed=[])], summary="s")
    if call_type == "E2":
        return schemas.LabelGap(elements=[schemas.LabelElement(
            label_element="bahasa_indonesia_text", rule_id="ID-LABEL-001", present="no", evidence_text=None,
            box_2d=None, image=None, who_fixes="exporter", note="Malay only")])
    if call_type == "L1":  # deliberately infeasible: everyone on S3
        import json, re
        ids = set(re.findall(r'"sme_id": "([^"]+)"', prompt))
        return schemas.ScheduleRecommendation(
            recommended_sailing_id="S3", assignments=[{"sme_id": i, "sailing_id": "S3", "note": ""} for i in ids],
            rationale="r", tradeoffs=[], messages=[])
    if call_type == "M1":
        return schemas.MarketExplanation(recommended_country="SA", summary="s", per_country=[])
    if call_type == "M2":
        return schemas.BuyerShortlist(top=[{"buyer_id": "NOT-A-BUYER", "reason": "x", "fit": "high"}])
    if call_type == "M3":
        return schemas.OutreachDraft(subject="Halo", body="Isi", language="id")
    raise AssertionError(call_type)


@pytest.fixture
def client(monkeypatch):
    mem = MemoryStore()
    seed_store(mem, quiet=True)
    set_store(mem)

    async def fake_generate(call_type, schema, *, system, prompt, images=None, tier="fast", temperature=0.2, cached=False):
        return fake_output(call_type, schema, prompt)

    sent = []

    async def fake_send(to, subject, body):
        sent.append((to, subject))
        return "id"

    from app.routers import export, market, outreach, pool, registration
    from app.services import email
    for mod in (export, market, outreach, pool, registration):
        monkeypatch.setattr(mod, "generate", fake_generate, raising=False)
    monkeypatch.setattr(email, "send", fake_send)
    from app.config import get_settings
    monkeypatch.setattr(get_settings(), "demo_inbox", "team@example.com")
    from app.main import app
    c = TestClient(app)
    c.sent = sent
    return c


def test_full_flow(client):
    img = ("l.jpg", io.BytesIO(b"\xff\xd8fake"), "image/jpeg")
    r = client.post("/api/register", data={"business_name": "Aida Premium Sambal", "state": "Kedah"},
                    files={"label_image": img, "cert_image": ("c.jpg", io.BytesIO(b"\xff\xd8c"), "image/jpeg")})
    assert r.status_code == 200, r.text
    p = r.json()
    assert p["halal_status"] == "verified_on_registration"
    assert p["hs4"] == "2103" and p["field_status"]["net_weight"]["confirm"] is True

    r = client.post(f"/api/products/{p['id']}/confirm", json={"fields": {"net_weight": "250 g"}})
    assert r.json()["field_status"]["net_weight"]["status"] == "user_confirmed"

    r = client.post("/api/export-cases", json={"product_id": p["id"], "destination": "ID", "buyer": {"name": "PT X"}})
    assert r.status_code == 200, r.text
    case = r.json()
    tasks = {t["rule_id"]: t for g in case["groups"] for t in g["tasks"]}
    assert "FAKE-1" not in tasks
    assert tasks["ID-HALAL-004"]["status"] == "done"
    assert tasks["ID-LABEL-001"]["status"] == "pending"
    assert tasks["ID-FOOD-002"]["status"] == "needs_review"
    assert "ID-HALAL-001" in tasks and "MY-GRANT-001" in tasks
    assert "SG-HALAL-001" not in tasks

    r = client.patch(f"/api/tasks/{tasks['ID-LABEL-001']['id']}", json={"user_marked_done": True})
    assert {t["rule_id"]: t for g in r.json()["groups"] for t in g["tasks"]}["ID-LABEL-001"]["status"] == "done"

    r = client.post(f"/api/export-cases/{case['case']['id']}/label-gap")
    assert r.status_code == 200, r.text
    els = r.json()["label_gap"]["elements"]
    assert any(e["label_element"] == "bpom_ml_number" and e["present"] == "unclear" for e in els)

    r = client.post("/api/pool/join", json={"case_id": case["case"]["id"], "pallets": 3, "pickup_state": "Kedah",
                                            "ready_date": (TODAY + timedelta(days=2)).isoformat(), "storage": "ambient"})
    assert r.status_code == 200, r.text
    pool = r.json()
    fills = {o["sailing_id"]: o["pallets_loaded"] for o in pool["options"]}
    assert fills == {"S1": 8, "S2": 9, "S3": 10}

    r = client.post(f"/api/pool/{pool['pool_id']}/schedule")
    rec = r.json()["recommendation"]
    assert rec["adjusted_by_rules"] is True and rec["recommended_sailing_id"] == "S2"

    r = client.post("/api/pool/join", json={"case_id": case["case"]["id"], "pallets": 3, "pickup_state": "Kedah",
                                            "ready_date": TODAY.isoformat(), "storage": "frozen"})
    assert r.json()["status"] == "reefer_unavailable"

    r = client.get(f"/api/market/{p['id']}")
    m = r.json()
    assert m["explanation"]["overridden_by_code"] is True
    assert m["explanation"]["recommended_country"] in ("ID", "SG")
    assert next(x for x in m["rows"] if x["country"] == "AE")["not_yet_verified"]

    r = client.get("/api/buyers/match", params={"product_id": p["id"], "country": "ID"})
    top = r.json()["top"]
    assert len(top) == 3 and all(t["buyer_id"].startswith("SAMPLE") for t in top)

    r = client.post("/api/outreach/draft", json={"product_id": p["id"], "buyer_ids": [top[0]["buyer_id"]]})
    d = r.json()["drafts"][0]
    r = client.post(f"/api/outreach/{d['id']}/approve", json={"subject": "Halo", "body": "Isi"})
    assert r.json()["sent_to"] == "team@example.com"
    assert client.sent[0][1].startswith("[DEMO → ")


def test_register_with_back_and_side_views(client):
    jpg = lambda n: (n, io.BytesIO(b"\xff\xd8fake"), "image/jpeg")
    r = client.post("/api/register", data={"business_name": "Aida Premium Sambal"},
                    files={"label_image": jpg("front.jpg"), "label_image_back": jpg("back.jpg"),
                           "label_image_side": jpg("side.jpg"), "cert_image": jpg("c.jpg")})
    assert r.status_code == 200, r.text
    views = r.json()["extraction"]["label_views"]
    assert [v["view"] for v in views] == ["back", "side"]
    # the label-gap check still runs with all three photos
    p = r.json()
    case = client.post("/api/export-cases", json={"product_id": p["id"], "destination": "ID", "buyer": {"name": "PT X"}}).json()
    assert client.post(f"/api/export-cases/{case['case']['id']}/label-gap").status_code == 200
    assert all("submit_url" in t for g in case["groups"] for t in g["tasks"])


def _register(client):
    jpg = ("l.jpg", io.BytesIO(b"\xff\xd8fake"), "image/jpeg")
    r = client.post("/api/register", data={"business_name": "Aida Premium Sambal"},
                    files={"label_image": jpg, "cert_image": ("c.jpg", io.BytesIO(b"\xff\xd8c"), "image/jpeg")})
    assert r.status_code == 200, r.text
    return r.json()


def test_case_opens_with_label_tasks_done(client, monkeypatch):
    import json
    from app.routers import export

    async def gen(call_type, schema, *, system, prompt, images=None, tier="fast", temperature=0.2, cached=False):
        if call_type == "E2":  # every requested label element is on the label
            req = json.loads(prompt.split("Required label elements:\n", 1)[1])
            return schemas.LabelGap(elements=[schemas.LabelElement(
                label_element=e["label_element"], rule_id=e["rule_id"], present="yes", evidence_text="x",
                box_2d=None, image=None, who_fixes="exporter", note="") for e in req])
        return fake_output(call_type, schema, prompt)

    monkeypatch.setattr(export, "generate", gen)
    p = _register(client)
    case = client.post("/api/export-cases", json={"product_id": p["id"], "destination": "ID", "buyer": {"name": "PT X"}}).json()
    assert case["label_gap"] is not None
    tasks = [t for g in case["groups"] for t in g["tasks"]]
    gap = {(e["label_element"], e["rule_id"]) for e in case["label_gap"]["elements"]}
    for t in tasks:
        if t["card_status"] == "VERIFIED" and any(r == t["rule_id"] for _, r in gap):
            assert t["status"] == "done", t["rule_id"]
    assert any(t["status"] == "done" and not t["user_marked_done"] and t["rule_id"] in {r for _, r in gap} for t in tasks)


def test_case_still_created_when_label_check_fails(client, monkeypatch):
    from app.routers import export

    async def gen(call_type, schema, **kw):
        if call_type == "E2":
            raise RuntimeError("model down")
        return fake_output(call_type, schema, kw["prompt"])

    monkeypatch.setattr(export, "generate", gen)
    p = _register(client)
    r = client.post("/api/export-cases", json={"product_id": p["id"], "destination": "ID", "buyer": {"name": "PT X"}})
    assert r.status_code == 200, r.text
    assert r.json()["label_gap"] is None


def test_case_returned_when_saving_label_check_fails(client, monkeypatch):
    from app import repo

    def boom(*a, **k):
        raise RuntimeError("db down")

    monkeypatch.setattr(repo, "insert_label_gap", boom)
    monkeypatch.setattr(repo, "latest_label_gap", boom)  # the whole label-gap table is down
    p = _register(client)
    r = client.post("/api/export-cases", json={"product_id": p["id"], "destination": "ID", "buyer": {"name": "PT X"}})
    assert r.status_code == 200, r.text
    assert r.json()["label_gap"] is None
    case = r.json()
    task = next(t for g in case["groups"] for t in g["tasks"])
    r = client.patch(f"/api/tasks/{task['id']}", json={"user_marked_done": True})
    assert r.status_code == 200, r.text


def test_pool_loads_when_a_product_list_field_is_text(client):
    """A product row whose cert_scope was saved as plain text (edited by hand) must not break the pool view."""
    from app.db import get_store
    store = get_store()
    pool = next(p for p in store.select("pools") if p["storage"] == "ambient")
    store.insert("smes", {"id": "sme-text", "name": "Hand-edited SME", "is_simulated": False})
    store.insert("products", {"id": "prod-text", "sme_id": "sme-text", "name": "Sambal",
                              "cert_scope": "AIDA SAMBAL BILIS 250 G", "ingredients": "chilli, anchovies"})
    store.insert("pool_members", {"pool_id": pool["id"], "sme_id": "sme-text", "product_id": "prod-text", "pallets": 1,
                                  "ready_date": (TODAY + timedelta(days=2)).isoformat(), "storage": "ambient",
                                  "is_simulated": False})
    assert client.get(f"/api/pool/{pool['id']}").status_code == 200
    p = client.get("/api/products/prod-text").json()
    assert p["cert_scope"] == ["AIDA SAMBAL BILIS 250 G"] and p["ingredients"] == ["chilli", "anchovies"]


def test_singapore_pool_join_and_schedule(client):
    """A Singapore export case can join the seeded Singapore pool and get a sailing."""
    img = ("l.jpg", io.BytesIO(b"\xff\xd8fake"), "image/jpeg")
    p = client.post("/api/register", data={"business_name": "Aida Premium Sambal", "state": "Kedah"},
                    files={"label_image": img, "cert_image": ("c.jpg", io.BytesIO(b"\xff\xd8c"), "image/jpeg")}).json()
    case = client.post("/api/export-cases", json={"product_id": p["id"], "destination": "SG", "buyer": {}}).json()
    r = client.post("/api/pool/join", json={"case_id": case["case"]["id"], "pallets": 2, "pickup_state": "Kedah",
                                            "ready_date": (TODAY + timedelta(days=1)).isoformat(), "storage": "ambient"})
    assert r.json()["status"] == "joined", r.text
    assert r.json()["pool"]["port_to"] == "Singapore" and len(r.json()["options"]) == 3
    r = client.post(f"/api/pool/{r.json()['pool_id']}/schedule")
    assert r.status_code == 200, r.text
    assert r.json()["recommendation"]["recommended_sailing_id"].startswith("SG")
