"""Market AI outreach (PRD 9.1 C): M3 drafts → owner approves → send (DEMO_INBOX in demo mode)."""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app import repo
from app.ai import prompts
from app.ai.client import dumps, generate
from app.ai.schemas import OutreachDraft
from app.services import email

router = APIRouter(prefix="/api/outreach", tags=["outreach"])

MAX_DRAFTS = 5
PLATFORM_LINE = "can ship through a shared container to reach your minimum order"
LANG_BY_COUNTRY = {"ID": "id", "SG": "en", "BN": "en", "AE": "en", "SA": "ar"}


class DraftBody(BaseModel):
    product_id: str
    buyer_ids: list[str] = Field(min_length=1)


@router.post("/draft")
async def draft(body: DraftBody, cached: bool = False):
    if len(body.buyer_ids) > MAX_DRAFTS:
        raise HTTPException(422, f"At most {MAX_DRAFTS} drafts per run")
    product = repo.get_product(body.product_id)
    sme = repo.get_sme(product.sme_id) if product.sme_id else None
    buyers = [repo.get_buyer(b) for b in body.buyer_ids]
    profile = {k: getattr(product, k) for k in ("name", "brand", "category", "net_weight", "storage_class",
                                                  "shelf_life_days", "cert_certifier", "halal_status")}

    async def one(b):
        lang = LANG_BY_COUNTRY.get(b.country or "", b.language or "en")
        ev = b.evidence or {}
        buyer_in = {"company": b.company, "country": b.country,
                    "sample_products": ev.get("sample_products"),
                    "malaysian_suppliers": ev.get("malaysian_suppliers_sample"),
                    "categories": b.categories}
        res = await generate(
            "M3", OutreachDraft, system=prompts.M3_OUTREACH, tier="fast", temperature=0.5, cached=cached,
            prompt=(f"Language: {lang}\nSME name: {sme.name if sme else 'the company'}\n"
                    f"Platform line: {PLATFORM_LINE}\nProduct profile (confirmed):\n{dumps(profile)}\n"
                    f"Buyer:\n{dumps(buyer_in)}"),
        )
        row = repo.create_outreach({"product_id": product.id, "buyer_id": b.buyer_id, "language": res.language,
                                    "subject": res.subject, "body": res.body, "status": "drafted"})
        return {**row.model_dump(mode="json"), "company": b.company}

    return {"drafts": await asyncio.gather(*(one(b) for b in buyers))}


class ApproveBody(BaseModel):
    subject: str
    body: str


@router.post("/{outreach_id}/approve")
async def approve(outreach_id: str, body: ApproveBody):
    o = repo.get_outreach(outreach_id)
    if o.status == "sent":
        raise HTTPException(409, "Already sent")
    b = repo.get_buyer(o.buyer_id)
    repo.update_outreach(outreach_id, {"subject": body.subject, "body": body.body, "status": "approved"})
    # Never send to buyers.email or public_contact while DEMO_MODE=true: resolve_recipient enforces it.
    to, prefix = email.resolve_recipient(b.company or b.buyer_id, None)
    try:
        await email.send(to, prefix + body.subject, body.body)
    except HTTPException:
        repo.update_outreach(outreach_id, {"status": "failed"})
        raise
    o = repo.update_outreach(outreach_id, {"status": "sent", "sent_to": to,
                                           "sent_at": datetime.now(timezone.utc)})
    return {**o.model_dump(mode="json"), "company": b.company}
