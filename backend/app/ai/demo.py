"""Demo mode: hardcoded AI results and a short simulated wait, used when the request has cached=true.

The footer switch is on by default, so the demo never waits on Gemini. Turning it off makes every call go to Gemini live.

FIXTURES maps a call type (R1, R2, M1, M2, E1, E2, L1) to the output that call should return, in the shape of
that call's response schema. A call type with no fixture falls back to the last stored ai_runs result for the same
input, then to a live Gemini call.
"""
from __future__ import annotations

import random
from typing import Any

# Export steps get a longer wait so the checklist build is visible; everything else 3–6 s.
SLOW_CALLS = {"E1", "E2"}

# Filled in once the demo product's label and certificate are final.
FIXTURES: dict[str, dict[str, Any]] = {}


def delay_s(call_type: str) -> float:
    return random.uniform(7.0, 8.0) if call_type in SLOW_CALLS else random.uniform(3.0, 6.0)


def fixture(call_type: str) -> dict[str, Any] | None:
    return FIXTURES.get(call_type)
