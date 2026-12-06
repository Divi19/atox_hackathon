"""Market AI outreach (PRD 9.1 C): M3 drafts → owner approves → send (DEMO_INBOX in demo mode)."""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app import repo
from app.services import email

router = APIRouter(prefix="/api/outreach", tags=["outreach"])

MAX_DRAFTS = 5
PLATFORM_LINE = "can ship through a shared container to reach your minimum order"
LANG_BY_COUNTRY = {"ID": "id", "SG": "en", "BN": "en", "AE": "en", "SA": "ar"}
DRAFT_DELAY_S = 5


def _template(lang: str, sme_name: str, p: dict, company: str, ev: dict) -> tuple[str, str]:
    """First-contact email built from the confirmed product profile and the buyer's public evidence only."""
    product = " ".join(x for x in (p.get("brand"), p.get("name")) if x) or "our halal food product"
    halal = "JAKIM halal certified" if (p.get("cert_certifier") or "").upper().find("JAKIM") >= 0 or \
        "jabatan kemajuan islam" in (p.get("cert_certifier") or "").lower() else "halal certified"
    days = p.get("shelf_life_days")
    mys = ev.get("malaysian_suppliers_sample") or []
    if lang == "id":
        hook = (f"Kami melihat {company} sudah mengimpor produk dari Malaysia (misalnya {', '.join(mys[:2])})." if mys
                else f"Kami menghubungi {company} sebagai importir makanan halal.")
        details = [f"Produk: {product}" + (f", {p['net_weight']}" if p.get("net_weight") else ""),
                   "Sertifikat halal JAKIM, yang diakui oleh BPJPH" if halal.startswith("JAKIM") else "Bersertifikat halal"]
        if days:
            details.append(f"Masa simpan: {days} hari")
        body = (f"Yth. Tim {company},\n\n{hook} Kami adalah {sme_name}, produsen makanan halal dari Malaysia, "
                f"dan ingin memperkenalkan produk kami.\n\n" + "\n".join(f"- {d}" for d in details) +
                "\n\nKami dapat mengirim melalui kontainer bersama sehingga pesanan minimum Anda tetap terpenuhi. "
                "Apakah Anda bersedia menerima katalog dan sampel?\n\nHormat kami,\n" + sme_name +
                "\n\nJika tidak berminat, cukup balas \"tidak\" dan kami tidak akan menghubungi lagi.")
        return f"Produk halal Malaysia untuk {company}: {product}", body
    if lang == "ar":
        body = (f"السادة فريق {company}،\n\nنحن {sme_name}، منتج أغذية حلال من ماليزيا. نود أن نعرض عليكم {product}"
                + (f" ({p['net_weight']})" if p.get("net_weight") else "") + "، وهو منتج حاصل على شهادة حلال"
                + (" من جاكيم" if halal.startswith("JAKIM") else "") + ".\n\n"
                "يمكننا الشحن عبر حاوية مشتركة لتلبية الحد الأدنى لطلبكم. هل تودون استلام الكتالوج وعينات؟\n\n"
                f"مع التحية،\n{sme_name}\n\nإذا لم تكونوا مهتمين، يكفي الرد بكلمة \"لا\" ولن نراسلكم مجددًا.")
        return f"منتج حلال من ماليزيا: {product}", body
    hook = (f"We noticed {company} already imports from Malaysia (for example {', '.join(mys[:2])})." if mys
            else f"We are reaching out to {company} as an importer of halal food.")
    details = [f"Product: {product}" + (f", {p['net_weight']}" if p.get("net_weight") else ""), halal.capitalize() if not halal.startswith("JAKIM") else halal]
    if days:
        details.append(f"Shelf life: {days} days")
    body = (f"Dear {company} team,\n\n{hook} We are {sme_name}, a halal food producer in Malaysia, and would like to "
            f"introduce our product.\n\n" + "\n".join(f"- {d}" for d in details) +
            f"\n\nWe {PLATFORM_LINE}. Would you like our catalogue and samples?\n\nBest regards,\n{sme_name}"
            "\n\nIf this isn't relevant, just reply \"no\" and we won't write again.")
    return f"Malaysian halal product for {company}: {product}", body


class DraftBody(BaseModel):
    product_id: str
    buyer_ids: list[str] = Field(min_length=1)


@router.post("/draft")
async def draft(body: DraftBody, cached: bool = False):  # `cached` kept so existing callers still work
    if len(body.buyer_ids) > MAX_DRAFTS:
        raise HTTPException(422, f"At most {MAX_DRAFTS} drafts per run")
    product = repo.get_product(body.product_id)
    sme = repo.get_sme(product.sme_id) if product.sme_id else None
    buyers = [repo.get_buyer(b) for b in body.buyer_ids]
    profile = {k: getattr(product, k) for k in ("name", "brand", "category", "net_weight", "storage_class",
                                                  "shelf_life_days", "cert_certifier", "halal_status")}

    def one(b):
        lang = LANG_BY_COUNTRY.get(b.country or "", b.language or "en")
        ev = b.evidence or {}
        subject, text = _template(lang, sme.name if sme else "our company", profile, b.company or "your team", ev)
        row = repo.create_outreach({"product_id": product.id, "buyer_id": b.buyer_id, "language": lang,
                                    "subject": subject, "body": text, "status": "drafted"})
        return {**row.model_dump(mode="json"), "company": b.company}

    # Drafts come from a fixed template (no Gemini call) for demo speed; the short wait keeps the "drafting" step visible.
    await asyncio.sleep(DRAFT_DELAY_S)
    return {"drafts": [one(b) for b in buyers]}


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
