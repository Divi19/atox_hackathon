"""Market AI score (PRD 9.1 A). Code computes every number; M1 only explains."""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.models import RuleCard

# Render deploys only backend/, so the trade cache lives in backend/data, found relative to this file (not the cwd).
BACKEND_DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"

WEIGHTS = {"import_demand": 25, "demand_growth": 10, "my_foothold": 15, "halal_acceptance": 25, "regulatory_friction": 25}
FACTOR_LABELS = {"import_demand": "Import demand", "demand_growth": "Demand growth", "my_foothold": "Malaysia's foothold",
                 "halal_acceptance": "Halal acceptance", "regulatory_friction": "Regulatory friction"}

# Hand-set importer-side registration steps per market (PRD 9.1 A), not a count of cards.
# ID: SIHALAL + BPOM ML; SG: SFA importer registration + permit; BN: BDFA PFIR; SA: unverified → factor dropped.
REGISTRATION_STEPS: dict[str, int | None] = {"ID": 2, "SG": 1, "BN": 1, "SA": None, "AE": None}

RECOMMENDABLE = {"ID", "SG"}
COMPARISON_ONLY = {"BN", "SA"}
NOT_YET_VERIFIED = {"AE"}
YEARS = ["2022", "2023", "2024"]


@lru_cache
def load_cache() -> dict[str, Any]:
    p = BACKEND_DATA_DIR / "comtrade_cache.json"
    if not p.exists():
        p = BACKEND_DATA_DIR / "comtrade_cache.sample.json"
    data = json.loads(p.read_text())
    data["_is_sample"] = p.name.endswith(".sample.json")
    return data


def _latest(series: dict[str, float | None] | None) -> tuple[str, float] | None:
    """Most recent year with a non-null value (e.g. AE 2024 null → 2023). Year keys are strings."""
    for y in sorted((series or {}).keys(), reverse=True):
        v = series[y]
        if v is not None:
            return str(y), float(v)
    return None


def _minmax(values: dict[str, float | None], invert: bool = False) -> dict[str, float | None]:
    present = {k: v for k, v in values.items() if v is not None}
    if not present:
        return {k: None for k in values}
    lo, hi = min(present.values()), max(present.values())
    out: dict[str, float | None] = {}
    for k, v in values.items():
        if v is None:
            out[k] = None
        elif hi == lo:
            out[k] = 100.0
        else:
            n = (v - lo) / (hi - lo) * 100
            out[k] = 100 - n if invert else n
    return out


def halal_acceptance(cards: list[RuleCard], country: str) -> float | None:
    """100 if a VERIFIED import card says JAKIM is recognised; 50 if only UNVERIFIED; 0 if none."""
    relevant = [c for c in cards if c.side == "import" and c.country == country and "-HALAL-" in c.rule_id
                and "JAKIM" in c.requirement]
    if any(c.status == "VERIFIED" for c in relevant):
        return 100.0
    if relevant:
        return 50.0
    return 0.0


def score_markets(hs4_options: list[str], markets: list[str], cards: list[RuleCard]) -> dict[str, Any]:
    cache = load_cache()
    hs4 = next((h for h in hs4_options if any(h in (cache["markets"].get(m) or {}) for m in markets)), None)
    if hs4 is None:
        return {"hs4": hs4_options[0] if hs4_options else None, "no_trade_data": True, "rows": [],
                "source": cache.get("source"), "is_sample": cache["_is_sample"]}

    raw: dict[str, dict[str, Any]] = {}
    for m in markets:
        d = (cache["markets"].get(m) or {}).get(hs4) or {}
        world = _latest(d.get("imports_world"))
        first = (d.get("imports_world") or {}).get(YEARS[0])
        growth = None
        if world and first and world[0] != YEARS[0] and first > 0:
            n = int(world[0]) - int(YEARS[0])
            growth = (world[1] / float(first)) ** (1 / n) - 1
        foothold = None
        if world and world[1] > 0:
            y = world[0]
            mine = (d.get("imports_from_MY") or {}).get(y)
            if mine is None:
                mine = (d.get("my_exports_to") or {}).get(y)
            foothold = float(mine) / world[1] if mine is not None else None
        raw[m] = {"year": world[0] if world else None, "imports_world": world[1] if world else None,
                  "cagr": growth, "foothold_share": foothold, "registration_steps": REGISTRATION_STEPS.get(m),
                  "halal": halal_acceptance(cards, m)}

    norm = {
        "import_demand": _minmax({m: r["imports_world"] for m, r in raw.items()}),
        "demand_growth": _minmax({m: r["cagr"] for m, r in raw.items()}),
        "my_foothold": _minmax({m: r["foothold_share"] for m, r in raw.items()}),
        "halal_acceptance": {m: r["halal"] for m, r in raw.items()},
        # Fewer steps = higher score: 1 step → 100, 2 steps → 50.
        "regulatory_friction": {m: (100.0 / r["registration_steps"]) if r["registration_steps"] else None
                                for m, r in raw.items()},
    }
    rows = []
    for m in markets:
        factors, total, wsum = [], 0.0, 0
        for f, w in WEIGHTS.items():
            v = norm[f][m]
            factors.append({"factor": f, "label": FACTOR_LABELS[f], "weight": w,
                            "score": round(v, 1) if v is not None else None, "missing": v is None})
            if v is not None:
                total += v * w
                wsum += w
        score = round(total / wsum, 1) if wsum else None  # renormalise over the factors present
        r = raw[m]
        rows.append({
            "country": m, "score": score, "factors": factors,
            "data_year": r["year"], "imports_world_usd": r["imports_world"],
            "demand_cagr": round(r["cagr"], 4) if r["cagr"] is not None else None,
            "my_share": round(r["foothold_share"], 4) if r["foothold_share"] is not None else None,
            "registration_steps": r["registration_steps"],
            "recommendable": m in RECOMMENDABLE,
            "comparison_only": m in COMPARISON_ONLY,
            "not_yet_verified": m in NOT_YET_VERIFIED,
        })
    top = sorted([r for r in rows if r["recommendable"] and r["score"] is not None], key=lambda r: -r["score"])
    return {"hs4": hs4, "no_trade_data": False, "rows": rows, "top_recommendable": top[0]["country"] if top else None,
            "source": cache.get("source"), "fetched": cache.get("fetched"), "is_sample": cache["_is_sample"]}
