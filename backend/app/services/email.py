"""Email via Resend REST (PRD 5, 9.1 C). DEMO_MODE=true always redirects to DEMO_INBOX."""
from __future__ import annotations

import httpx
from fastapi import HTTPException

from app.config import get_settings


def resolve_recipient(company: str, real_address: str | None) -> tuple[str, str]:
    """Returns (to, subject_prefix). Never returns a buyer/SME address while DEMO_MODE=true."""
    s = get_settings()
    if s.demo_mode:
        if not s.demo_inbox:
            raise HTTPException(503, "DEMO_INBOX is not set on the backend.")
        return s.demo_inbox, f"[DEMO → {company}] "
    # Hackathon rule (PRD 0.5 / 9.1): no email reaches a real company. Real sending stays off.
    raise HTTPException(403, "Real sending is disabled during the hackathon. Set DEMO_MODE=true.")


async def send(to: str, subject: str, body: str) -> str:
    s = get_settings()
    if not s.resend_api_key:
        raise HTTPException(503, "RESEND_API_KEY is not set on the backend.")
    async with httpx.AsyncClient(timeout=20) as client:
        r = await client.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {s.resend_api_key}"},
            json={"from": s.email_from, "to": [to], "subject": subject, "text": body},
        )
    if r.status_code >= 300:
        raise HTTPException(502, f"Resend failed: {r.status_code} {r.text[:300]}")
    return r.json().get("id", "")
