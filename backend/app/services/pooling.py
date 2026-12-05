"""Logistics AI code tools (PRD 9.3): evaluate_sailing, layout, cost. Pure functions, no I/O.

All cost inputs are INDICATIVE (forwarder estimates 2026) and labelled so on screen.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Any

FREIGHT_USD = 475.0          # midpoint of USD 350–600, Port Klang → Jakarta 20ft (INDICATIVE)
LOCAL_USD = 200.0            # local charges (INDICATIVE)
CONTAINER_COST_USD = FREIGHT_USD + LOCAL_USD
PALLET_M3 = 1.8              # pallet volume parameter for the LCL estimate
LCL_USD_PER_M3 = 37.5 + 10.0  # midpoint of USD 25–50/m³ + ~USD 10/m³ handling (INDICATIVE)
MIN_SHELF_LIFE_AT_ETA_DAYS = 60

GRID_ROWS, GRID_COLS = 2, 5


@dataclass
class Member:
    sme_id: str
    name: str
    pallets: int
    ready_date: date
    cert_expiry: date | None
    shelf_life_days: int | None
    importer_deadline: date | None
    is_user: bool = False
    is_simulated: bool = True
    product: str | None = None


@dataclass
class SailingIn:
    id: str
    cutoff_date: date
    etd: date
    eta: date
    capacity_pallets: int = 10


def check_member(m: Member, s: SailingIn) -> str | None:
    """Eligibility checks in PRD order. Returns the reason code of the first failed check, or None."""
    if m.ready_date > s.cutoff_date:
        return "not_ready"
    if m.cert_expiry is None or m.cert_expiry < s.eta:
        # A missing expiry can't be shown to cover the voyage, so it is treated as expiring.
        return "cert_expires_before_arrival"
    if m.shelf_life_days is not None:
        remaining = m.shelf_life_days - (s.eta - m.ready_date).days
        if remaining < MIN_SHELF_LIFE_AT_ETA_DAYS:
            return "short_shelf_life"
    if m.importer_deadline is not None and s.eta > m.importer_deadline:
        return "misses_importer_deadline"
    return None


def cost_rows(loaded: list[Member], pallets_loaded: int, usd_myr: float | None) -> list[dict[str, Any]]:
    per_pallet = CONTAINER_COST_USD / pallets_loaded if pallets_loaded else None
    rows = []
    for m in loaded:
        pooled = round(per_pallet * m.pallets, 2) if per_pallet else None
        alone_fcl = CONTAINER_COST_USD
        alone_lcl = round(m.pallets * PALLET_M3 * LCL_USD_PER_M3, 2)
        row = {"sme_id": m.sme_id, "name": m.name, "pallets": m.pallets, "pooled_usd": pooled,
               "alone_own_20ft_usd": alone_fcl, "alone_lcl_usd": alone_lcl}
        if usd_myr:
            row.update({k.replace("_usd", "_myr"): round(v * usd_myr, 2) if v is not None else None
                        for k, v in list(row.items()) if k.endswith("_usd")})
        rows.append(row)
    return rows


def evaluate_sailing(members: list[Member], s: SailingIn, usd_myr: float | None = None) -> dict[str, Any]:
    eligible, excluded = [], []
    for m in members:
        reason = check_member(m, s)
        if reason:
            excluded.append({"sme_id": m.sme_id, "sme": m.name, "pallets": m.pallets, "reason": reason})
        else:
            eligible.append(m)
    # Fill by earliest importer_deadline (none last), then earliest ready_date.
    eligible.sort(key=lambda m: (m.importer_deadline is None, m.importer_deadline or date.max, m.ready_date))
    loaded, used = [], 0
    for m in eligible:
        if used + m.pallets <= s.capacity_pallets:
            loaded.append(m)
            used += m.pallets
        else:
            excluded.append({"sme_id": m.sme_id, "sme": m.name, "pallets": m.pallets, "reason": "overflow"})
    per_pallet = round(CONTAINER_COST_USD / used, 2) if used else None
    return {
        "sailing_id": s.id,
        "cutoff_date": s.cutoff_date.isoformat(), "etd": s.etd.isoformat(), "eta": s.eta.isoformat(),
        "capacity_pallets": s.capacity_pallets,
        "loaded": [{"sme_id": m.sme_id, "sme": m.name, "pallets": m.pallets, "is_user": m.is_user} for m in loaded],
        "excluded": excluded,
        "pallets_loaded": used,
        "utilisation": round(used / s.capacity_pallets, 3) if s.capacity_pallets else 0,
        "cost_per_pallet_usd": per_pallet,
        "cost_per_sme": cost_rows(loaded, used, usd_myr),
    }


def layout(loaded: list[dict[str, Any]], members_by_id: dict[str, Member]) -> list[dict[str, Any]]:
    """Assign pallets to a 2×5 grid of slots (schematic, not to scale)."""
    slots, i = [], 0
    for entry in loaded:
        m = members_by_id[entry["sme_id"]]
        for _ in range(m.pallets):
            if i >= GRID_ROWS * GRID_COLS:
                break
            slots.append({"slot": i, "row": i // GRID_COLS, "col": i % GRID_COLS, "sme_id": m.sme_id,
                          "sme": m.name, "is_user": m.is_user, "is_simulated": m.is_simulated})
            i += 1
    for j in range(i, GRID_ROWS * GRID_COLS):
        slots.append({"slot": j, "row": j // GRID_COLS, "col": j % GRID_COLS, "sme_id": None, "sme": None,
                      "is_user": False, "is_simulated": False})
    return slots


def options_table(members: list[Member], sailings: list[SailingIn], usd_myr: float | None = None) -> list[dict[str, Any]]:
    return [evaluate_sailing(members, s, usd_myr) for s in sailings]


def misses_deadline(option: dict[str, Any]) -> bool:
    return any(e["reason"] == "misses_importer_deadline" for e in option["excluded"])


def best_feasible_option(options: list[dict[str, Any]]) -> dict[str, Any]:
    """Code fallback: highest utilisation without missed deadlines (earliest ETA breaks ties)."""
    pool = [o for o in options if not misses_deadline(o)] or options
    return sorted(pool, key=lambda o: (-o["utilisation"], o["eta"]))[0]


def fallback_assignments(options: list[dict[str, Any]], members: list[Member], chosen: dict[str, Any]) -> list[dict[str, Any]]:
    """Members loaded on the chosen sailing go there; others go to their earliest sailing where they load, else null."""
    out = []
    loaded_on = {o["sailing_id"]: {e["sme_id"] for e in o["loaded"]} for o in options}
    for m in members:
        if m.sme_id in loaded_on[chosen["sailing_id"]]:
            sid = chosen["sailing_id"]
        else:
            sid = next((o["sailing_id"] for o in sorted(options, key=lambda o: o["eta"])
                        if m.sme_id in loaded_on[o["sailing_id"]]), None)
        out.append({"sme_id": m.sme_id, "sailing_id": sid, "note": "Assigned by code rules."})
    return out


def validate_assignments(assignments: list[dict[str, Any]], members: list[Member], sailings: list[SailingIn]) -> list[str]:
    """Problems with a proposed plan: ineligible members or over-capacity sailings. Empty list = feasible."""
    problems = []
    by_member = {m.sme_id: m for m in members}
    by_sailing = {s.id: s for s in sailings}
    load: dict[str, int] = {}
    seen = set()
    for a in assignments:
        m = by_member.get(a["sme_id"])
        if m is None:
            problems.append(f"unknown sme {a['sme_id']}")
            continue
        seen.add(m.sme_id)
        sid = a.get("sailing_id")
        if sid is None:
            continue
        s = by_sailing.get(sid)
        if s is None:
            problems.append(f"unknown sailing {sid}")
            continue
        reason = check_member(m, s)
        if reason:
            problems.append(f"{m.name} on {sid}: {reason}")
        load[sid] = load.get(sid, 0) + m.pallets
    for sid, n in load.items():
        if n > by_sailing[sid].capacity_pallets:
            problems.append(f"{sid} over capacity ({n} pallets)")
    for m in members:
        if m.sme_id not in seen:
            problems.append(f"{m.name} has no assignment")
    return problems
