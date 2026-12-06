"""Registration (PRD 9.0): label + certificate photos → product profile, halal check once."""
from __future__ import annotations

import asyncio
import uuid
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel

from app import repo
from app.ai import prompts
from app.ai.client import generate
from app.ai.schemas import CertificateExtraction, LabelExtraction
from app.models import as_str_list
from app.services.registration import EDITABLE_FIELDS, build_profile, halal_status, parse_iso

router = APIRouter(prefix="/api", tags=["registration"])

SCREEN_NOTE = "Read by AI from your upload; not verified with JAKIM."
ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"}
MAX_BYTES = 10 * 1024 * 1024


async def _read_image(f: UploadFile) -> tuple[bytes, str]:
    data = await f.read()
    mime = (f.content_type or "image/jpeg").lower()
    if mime not in ALLOWED_MIME:
        raise HTTPException(415, f"{f.filename}: upload a JPEG, PNG, WEBP or HEIC photo")
    if len(data) > MAX_BYTES:
        raise HTTPException(413, f"{f.filename}: photo is larger than 10 MB")
    return data, mime


def product_view(p) -> dict[str, Any]:
    d = p.model_dump(mode="json")
    sme = None
    if p.sme_id:
        try:
            sme = repo.get_sme(p.sme_id).model_dump(mode="json")
        except HTTPException:
            pass
    reasons = ((p.extraction or {}).get("halal_reasons")) or []
    d.update({"sme": sme, "halal_reasons": reasons, "screen_note": SCREEN_NOTE})
    return d


@router.post("/register")
async def register(
    business_name: str = Form(...),
    state: str = Form(""),
    contact_email: str = Form(""),
    label_image: UploadFile = File(...),  # front of the pack
    cert_image: UploadFile = File(...),
    label_image_back: UploadFile | None = File(None),
    label_image_side: UploadFile | None = File(None),
    label_image_side2: UploadFile | None = File(None),
    cached: bool = False,
):
    label_bytes, label_mime = await _read_image(label_image)
    cert_bytes, cert_mime = await _read_image(cert_image)
    # Optional extra views of the pack. Printed fields are often on the back or side, so extraction sees all of them.
    extra_views: list[tuple[str, bytes, str]] = []
    for view, f in (("back", label_image_back), ("side", label_image_side), ("side2", label_image_side2)):
        if f is not None and f.filename:
            data, mime = await _read_image(f)
            extra_views.append((view, data, mime))

    label, cert = await asyncio.gather(
        generate("R1", LabelExtraction, system=prompts.R1_LABEL, prompt="Extract the product fields from these label photos (front first, then back and sides if given).",
                 images=[(label_bytes, label_mime)] + [(d, m) for _, d, m in extra_views], tier="fast", cached=cached),
        generate("R2", CertificateExtraction, system=prompts.R2_CERT, prompt="Extract the fields from this halal certificate.",
                 images=[(cert_bytes, cert_mime)], tier="fast", cached=cached),
    )

    sme = repo.create_sme(business_name, state or None, contact_email or None)
    key = uuid.uuid4().hex
    label_path = repo.upload_file(f"{sme.id}/{key}-label", label_bytes, label_mime)
    cert_path = repo.upload_file(f"{sme.id}/{key}-cert", cert_bytes, cert_mime)
    label_views = [{"view": v, "path": repo.upload_file(f"{sme.id}/{key}-label-{v}", d, m), "mime": m} for v, d, m in extra_views]

    profile, field_status = build_profile(label, cert)
    status, reasons = halal_status(profile, cert.company_name)
    product = repo.create_product({
        **profile, "sme_id": sme.id, "halal_status": status,
        "label_image_path": label_path, "cert_image_path": cert_path,
        "extraction": {"label": label.model_dump(mode="json"), "certificate": cert.model_dump(mode="json"),
                       "cert_company_name": cert.company_name, "halal_reasons": reasons,
                       "label_mime": label_mime, "cert_mime": cert_mime, "label_views": label_views},
        "field_status": field_status,
    })
    return product_view(product)


class ConfirmBody(BaseModel):
    fields: dict[str, Any] = {}
    cert_company_name: str | None = None


@router.post("/products/{product_id}/confirm")
def confirm(product_id: str, body: ConfirmBody):
    p = repo.get_product(product_id)
    unknown = set(body.fields) - EDITABLE_FIELDS
    if unknown:
        raise HTTPException(422, f"Not editable: {', '.join(sorted(unknown))}")
    patch: dict[str, Any] = dict(body.fields)
    if "cert_expiry" in patch:
        patch["cert_expiry"] = parse_iso(patch["cert_expiry"])
    for k in ("ingredients", "label_languages", "risk_flags", "cert_scope"):  # always stored as lists
        if k in patch:
            patch[k] = as_str_list(patch[k])
    if "shelf_life_days" in patch and patch["shelf_life_days"] in ("", None):
        patch["shelf_life_days"] = None
    field_status = dict(p.field_status or {})
    for k in body.fields:
        field_status[k] = {**(field_status.get(k) or {}), "status": "user_confirmed", "confirm": False}
    extraction = dict(p.extraction or {})
    if body.cert_company_name is not None:
        extraction["cert_company_name"] = body.cert_company_name

    merged = {**p.model_dump(), **patch}
    status, reasons = halal_status(merged, extraction.get("cert_company_name"))  # code sets halal_status
    extraction["halal_reasons"] = reasons
    p = repo.update_product(product_id, {**patch, "field_status": field_status, "extraction": extraction,
                                         "halal_status": status})
    return product_view(p)


@router.get("/products/{product_id}")
def get_product(product_id: str):
    return product_view(repo.get_product(product_id))


@router.get("/products/{product_id}/image/{kind}")
def product_image(product_id: str, kind: str):
    p = repo.get_product(product_id)
    path = {"label": p.label_image_path, "cert": p.cert_image_path}.get(kind)
    mime = (p.extraction or {}).get(f"{kind}_mime", "image/jpeg")
    if kind.startswith("label-"):  # extra pack views: label-back, label-side, label-side2
        v = next((v for v in (p.extraction or {}).get("label_views") or [] if v.get("view") == kind[6:]), None)
        path, mime = (v.get("path"), v.get("mime", "image/jpeg")) if v else (None, mime)
    if not path:
        raise HTTPException(404, "No image")
    try:
        data = repo.download_file(path)
    except Exception as e:
        raise HTTPException(404, f"Image not found in storage: {e}") from e
    return Response(content=data, media_type=mime, headers={"Cache-Control": "private, max-age=3600"})
