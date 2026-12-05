"""Market AI (PRD 9.1): market analysis (code score + M1) and buyer matching (code filter + M2)."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app import repo
from app.ai import prompts
from app.ai.client import dumps, generate
from app.ai.schemas import BuyerShortlist, MarketExplanation
from app.services import buyer_match, market_score
from app.services.registration import hs4_candidates

router = APIRouter(prefix="/api", tags=["market"])


@router.get("/market/{product_id}")
async def market(product_id: str, markets: str = "ID,SG,BN,SA", cached: bool = False):
    product = repo.get_product(product_id)
    wanted = [m.strip().upper() for m in markets.split(",") if m.strip()]
    if "AE" not in wanted:
        wanted.append("AE")  # UAE always appears, as "not yet verified"
    table = market_score.score_markets(hs4_candidates(product.category, product.hs4), wanted, repo.list_rule_cards())
    if table["no_trade_data"]:
        return {**table, "explanation": None, "message": "No trade data for this product."}

    ai_table = [{"country": r["country"], "score": r["score"],
                 "factors": [{"factor": f["label"], "score": f["score"]} for f in r["factors"]],
                 "imports_world_usd": r["imports_world_usd"], "data_year": r["data_year"],
                 "status": "recommendable" if r["recommendable"] else
                 ("not_yet_verified" if r["not_yet_verified"] else "comparison_only")} for r in table["rows"]]
    expl = await generate("M1", MarketExplanation, system=prompts.M1_MARKET, tier="fast", cached=cached,
                          prompt=f"Product HS4 {table['hs4']} ({product.category}).\nScore table:\n{dumps(ai_table)}")
    out = expl.model_dump(mode="json")
    # Code check: the recommendation must be the top-scoring recommendable market.
    out["overridden_by_code"] = out["recommended_country"] != table["top_recommendable"]
    out["recommended_country"] = table["top_recommendable"]
    return {**table, "explanation": out}


@router.get("/buyers/match")
async def buyers_match(product_id: str, country: str, cached: bool = False):
    product = repo.get_product(product_id)
    country = country.upper()
    buyers = repo.list_buyers(country)
    if not buyers:
        names = {"SG": "Singapore"}
        return {"country": country, "candidates": [], "top": [],
                "message": f"No buyer data for {names.get(country, country)} yet"}
    candidates = buyer_match.match(buyers, product, country)
    if not candidates:
        return {"country": country, "candidates": [], "top": [], "message": "No matching buyers for this product."}

    ai_in = [{k: c[k] for k in ("buyer_id", "company", "city", "categories", "hs4", "evidence_type",
                                "match_strength", "evidence_line", "flags", "evidence")} for c in candidates]
    profile = {k: getattr(product, k) for k in ("name", "category", "hs4", "cert_certifier")}
    short = await generate("M2", BuyerShortlist, system=prompts.M2_BUYERS, tier="fast", cached=cached,
                           prompt=f"Product:\n{dumps(profile)}\n\nCandidates:\n{dumps(ai_in)}")
    by_id = {c["buyer_id"]: c for c in candidates}
    top, seen = [], set()
    for t in short.top:  # code check: every buyer_id must be one of the candidates
        if t.buyer_id in by_id and t.buyer_id not in seen:
            seen.add(t.buyer_id)
            top.append({**by_id[t.buyer_id], "reason": t.reason, "fit": t.fit})
    for c in candidates:  # top up from the code ranking if the model returned fewer than 3 valid ids
        if len(top) >= 3:
            break
        if c["buyer_id"] not in seen:
            seen.add(c["buyer_id"])
            top.append({**c, "reason": None, "fit": None})
    return {"country": country, "candidates": candidates, "top": top[:3]}
