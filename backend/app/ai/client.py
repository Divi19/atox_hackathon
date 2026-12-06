"""Gemini wrapper (PRD section 5, "Gemini usage rules").

- Model IDs come from GEMINI_MODEL_FAST / GEMINI_MODEL_REASON (never hard-coded).
- Every call uses response_mime_type=application/json + response_schema=<Pydantic model>.
- Parse into the model; on a validation error retry once with the error appended, then fail visibly.
- Keys come from GEMINI_API_KEY_1..5 (empty ones skipped), one client per key, created at startup.
  On 429 RESOURCE_EXHAUSTED the call switches to the next key and retries; it fails once every key has hit 429.
  Keys are never logged (only their position, e.g. "key 2 of 3").
- Retry with exponential backoff on HTTP 503 (3 tries).
- Every call is logged to ai_runs (call type, model, input hash, output, latency).
- cached=True is demo mode (footer switch on): a simulated wait, then the hardcoded result from app/ai/demo.py,
  else the last stored ai_runs output for the same call type + input hash, else a live call.
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import time
from typing import Literal, TypeVar

from fastapi import HTTPException
from pydantic import BaseModel, ValidationError

from app import repo
from app.ai import demo
from app.config import get_settings

log = logging.getLogger("halalship.ai")
T = TypeVar("T", bound=BaseModel)
Tier = Literal["fast", "reason"]

_clients: list = []  # one google-genai client per key, in GEMINI_API_KEY_1..5 order
_current = 0         # index of the key in use; moves on when a key hits 429


def init_clients() -> int:
    """Create one client per configured key (called at app startup). Returns how many keys are configured."""
    global _clients, _current
    keys = get_settings().gemini_api_keys
    if keys:
        from google import genai

        _clients = [genai.Client(api_key=k) for k in keys]
    else:
        _clients = []
    _current = 0
    log.info("Gemini: %d API key(s) configured", len(_clients))
    return len(_clients)


def _genai_clients() -> list:
    if not _clients:
        init_clients()
    if not _clients:
        raise HTTPException(503, "No Gemini API key is set on the backend (GEMINI_API_KEY_1..5). "
                                 "Set one, or use cached results.")
    return _clients


def _is_exhausted(e) -> bool:
    return getattr(e, "code", None) == 429 or getattr(e, "status", None) == "RESOURCE_EXHAUSTED"


async def call_gemini(make):
    """Run make(client) on the current key; on 429 RESOURCE_EXHAUSTED switch to the next key and retry.
    Raises the last 429 error once every key has failed with it. Other errors are raised unchanged."""
    global _current
    from google.genai import errors

    clients = _genai_clients()
    n = len(clients)
    tried: set[int] = set()
    while True:
        idx = _current % n
        if idx in tried:  # another request already moved the pointer back to a key we tried
            idx = next(i for i in ((idx + k) % n for k in range(n)) if i not in tried)
        try:
            return await make(clients[idx])
        except errors.APIError as e:
            if not _is_exhausted(e):
                raise
            tried.add(idx)
            if len(tried) >= n:
                log.warning("Gemini: all %d key(s) hit 429 RESOURCE_EXHAUSTED", n)
                raise
            nxt = next(i for i in ((idx + k) % n for k in range(1, n + 1)) if i not in tried)
            if _current % n == idx:
                _current = nxt
            log.warning("Gemini: key %d of %d hit 429 RESOURCE_EXHAUSTED; switching to key %d", idx + 1, n, nxt + 1)


def _model(tier: Tier) -> str:
    s = get_settings()
    m = s.gemini_model_fast if tier == "fast" else s.gemini_model_reason
    if not m:
        raise HTTPException(503, f"GEMINI_MODEL_{tier.upper()} is not set on the backend.")
    return m


def input_hash(call_type: str, system: str, prompt: str, images: list[tuple[bytes, str]] | None) -> str:
    h = hashlib.sha256()
    for part in (call_type, system, prompt):
        h.update(part.encode())
        h.update(b"\x00")
    for data, mime in images or []:
        h.update(hashlib.sha256(data).digest())
        h.update(mime.encode())
    return h.hexdigest()


async def generate(
    call_type: str,
    schema: type[T],
    *,
    system: str,
    prompt: str,
    images: list[tuple[bytes, str]] | None = None,
    tier: Tier = "fast",
    temperature: float = 0.2,
    cached: bool = False,
) -> T:
    """One structured Gemini call. `images` is a list of (bytes, mime_type)."""
    ihash = input_hash(call_type, system, prompt, images)
    if cached:  # demo mode (footer switch on): simulated wait, then the hardcoded result
        await asyncio.sleep(demo.delay_s(call_type))
        fx = demo.fixture(call_type)
        if fx is not None:
            return schema.model_validate(fx)
        hit = repo.cached_ai_run(call_type, ihash)
        if hit is not None:
            try:
                return schema.model_validate(hit.output)
            except ValidationError:
                log.warning("cached %s output no longer matches schema; running live", call_type)

    from google.genai import errors, types

    model = _model(tier)
    config = types.GenerateContentConfig(
        system_instruction=system,
        response_mime_type="application/json",
        response_schema=schema,
        temperature=temperature,
    )
    image_parts = [types.Part.from_bytes(data=d, mime_type=m) for d, m in images or []]

    text_prompt = prompt
    last_error: str | None = None
    for attempt in range(2):  # 1 try + 1 retry on a validation error
        started = time.perf_counter()
        resp = None
        for backoff in range(3):  # 3 tries on 503; 429 switches keys inside call_gemini
            try:
                resp = await call_gemini(lambda c, p=text_prompt: c.aio.models.generate_content(
                    model=model, contents=[p, *image_parts], config=config))
                break
            except errors.APIError as e:
                if e.code == 503 and backoff < 2:
                    await asyncio.sleep(2 ** (backoff + 1))
                    continue
                if _is_exhausted(e):
                    raise HTTPException(502, f"Gemini {call_type} failed: every API key hit its rate limit "
                                             f"(429 RESOURCE_EXHAUSTED). Wait a minute or use cached results.") from e
                raise HTTPException(502, f"Gemini {call_type} failed: {e.code} {e.message}") from e
        latency_ms = int((time.perf_counter() - started) * 1000)
        raw = resp.text if resp is not None else ""
        try:
            parsed = schema.model_validate(json.loads(raw))
        except (ValidationError, json.JSONDecodeError, TypeError) as e:
            last_error = str(e)[:1500]
            log.warning("%s attempt %d invalid JSON: %s", call_type, attempt + 1, last_error)
            text_prompt = (f"{prompt}\n\nYour previous answer did not match the required JSON schema. "
                           f"Error:\n{last_error}\nReturn valid JSON for the schema only.")
            continue
        try:
            repo.log_ai_run(call_type, model, ihash, parsed.model_dump(mode="json"), latency_ms)
        except Exception:  # logging must never break the demo
            log.exception("ai_runs logging failed")
        return parsed
    raise HTTPException(502, f"Gemini {call_type} returned invalid output twice: {last_error}")


def dumps(obj) -> str:
    """Stable JSON for prompts (stable input hash → cache hits)."""
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, default=str, indent=1)
