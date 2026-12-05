"""PRD 9.3 acceptance: the demo pool must give the S1/S2/S3 picture."""
from datetime import date, timedelta

from app.services.pooling import (Member, SailingIn, best_feasible_option, fallback_assignments, layout,
                                  options_table, validate_assignments)

D = date(2026, 12, 6)
d = lambda n: D + timedelta(days=n)  # noqa: E731


def demo():
    members = [
        Member("aida", "Aida Premium Sambal", 3, d(2), d(365), 365, None, is_user=True, is_simulated=False),
        Member("makteh", "Mak Teh Biscuits", 3, d(3), d(300), 270, None),
        Member("kopi", "Kopi Warisan Ipoh", 2, d(4), d(200), 365, None),
        Member("rempah", "Rempah Tok Wan", 2, d(8), d(12), 180, None),
        Member("kerepek", "Kerepek Pak Abu", 1, d(9), d(250), 120, d(16)),
        Member("mee", "Mee Kuning Seri", 2, d(12), d(400), 180, None),
    ]
    sailings = [SailingIn("S1", d(4), d(6), d(9)), SailingIn("S2", d(10), d(12), d(15)),
                SailingIn("S3", d(16), d(18), d(21))]
    return members, sailings


def reasons(opt):
    return {e["sme_id"]: e["reason"] for e in opt["excluded"]}


def test_s1_s2_s3_picture():
    members, sailings = demo()
    s1, s2, s3 = options_table(members, sailings)
    assert s1["pallets_loaded"] == 8 and {x["sme_id"] for x in s1["loaded"]} == {"aida", "makteh", "kopi"}
    assert s2["pallets_loaded"] == 9 and "kerepek" in {x["sme_id"] for x in s2["loaded"]}
    assert reasons(s2)["rempah"] == "cert_expires_before_arrival"
    assert s3["pallets_loaded"] == 10
    assert reasons(s3)["kerepek"] == "misses_importer_deadline"
    assert reasons(s3)["rempah"] == "cert_expires_before_arrival"
    assert s3["cost_per_pallet_usd"] == 67.5


def test_fallback_picks_s2_and_is_feasible():
    members, sailings = demo()
    opts = options_table(members, sailings)
    best = best_feasible_option(opts)
    assert best["sailing_id"] == "S2"
    plan = fallback_assignments(opts, members, best)
    assert validate_assignments(plan, members, sailings) == []
    assert {a["sme_id"]: a["sailing_id"] for a in plan}["rempah"] is None


def test_validation_catches_ineligible():
    members, sailings = demo()
    bad = [{"sme_id": m.sme_id, "sailing_id": "S3"} for m in members]
    problems = validate_assignments(bad, members, sailings)
    assert any("Kerepek" in p for p in problems) and any("Rempah" in p for p in problems)


def test_layout_grid():
    members, sailings = demo()
    opt = options_table(members, sailings)[0]
    slots = layout(opt["loaded"], {m.sme_id: m for m in members})
    assert len(slots) == 10 and sum(1 for s in slots if s["sme_id"]) == 8
