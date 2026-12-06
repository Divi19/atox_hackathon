"""HalalShip backend (PRD sections 5–7)."""
import asyncio
import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.ai import demo
from app.ai.client import init_clients
from app.config import get_settings
from app.routers import export, market, outreach, pool, registration

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_clients()  # one Gemini client per GEMINI_API_KEY_n, created at startup
    yield


app = FastAPI(title="HalalShip API", version="0.1.0", lifespan=lifespan)
settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_origin_regex=r"https://.*\.vercel\.app",  # Vercel preview deployments
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def demo_pacing(request: Request, call_next):
    """Demo mode (cached=true): an AI step takes its target time in total (export 7–8 s, others 3–6 s).
    The wait tops up the real work, so it never adds on top of database or upload time."""
    target = demo.target_s(request.method, request.url.path) if request.query_params.get("cached") == "true" else None
    started = time.perf_counter()
    response = await call_next(request)
    if target is not None:
        await asyncio.sleep(max(0.0, target - (time.perf_counter() - started)))
    return response


@app.get("/health")
def health():
    """Keep-alive for cron-job.org. No DB or AI work."""
    return {"ok": True}


@app.get("/api/meta")
def meta():
    """What the frontend needs to label things honestly (no secrets)."""
    s = get_settings()
    from app.services.market_score import load_cache

    return {
        "demo_mode": s.demo_mode,
        "storage": "supabase" if s.use_supabase else "memory",
        "gemini_configured": bool(s.gemini_api_keys and s.gemini_model_fast and s.gemini_model_reason),
        "email_configured": bool(s.resend_api_key and s.demo_inbox),
        "usd_myr": s.usd_myr_rate,
        "comtrade_is_sample": load_cache()["_is_sample"],
    }


for r in (registration.router, market.router, outreach.router, export.router, pool.router):
    app.include_router(r)
