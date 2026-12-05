# HalalShip

Export advice and shared shipping for Malaysian halal food SMEs (ATOX × TAMAPUSC Malaysia AI Hackathon 2026, team Runtime Terrors MY-24).
The spec is the PRD v2.1; this repo follows its sections 5–12.

- **Market AI** finds a market and a buyer (only when the SME has no buyer).
- **Export AI** lists Malaysia export + destination import requirements, who acts on each, and the label gap. Guidance only.
- **Logistics AI** pools pallets with other verified halal exporters into one 20ft container and picks the sailing.

```
/frontend          Next.js (App Router, TS, Tailwind) → Vercel, root dir "frontend"
/backend           FastAPI + Gemini (google-genai) → Render, root dir "backend"
  app/main.py        app, CORS, /health, /api/meta
  app/config.py      env vars
  app/db.py          Supabase store (+ in-memory fallback when Supabase env is empty)
  app/models.py      typed rows for every table in supabase/schema.sql
  app/repo.py        typed queries used by routers/services
  app/ai/            client.py (retry, JSON schema, ai_runs log, ?cached=true), prompts.py, schemas.py
  app/services/      registration, export_tasks, market_score, buyer_match, pooling, email
  app/routers/       registration, market, outreach, export, pool
  scripts/seed.py    writes generated /data files, loads /data into Supabase (dates relative to today)
  tests/             pooling S1/S2/S3 acceptance + full API flow with AI stubbed
/data              rule_cards.json, demo_pool.json, sailings.json (generated from PRD tables)
                   buyers.json, comtrade_cache.json (from research; *.sample.json stubs until they land)
/supabase/schema.sql
```

## Run locally

Backend (Python 3.11+):

```bash
cd backend
python3.11 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env      # fill GEMINI_API_KEY_1 (up to _5), GEMINI_MODEL_FAST, GEMINI_MODEL_REASON at minimum
.venv/bin/uvicorn app.main:app --reload --port 8000
```

With `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` empty, the backend uses an in-memory store seeded from `/data`
on startup (data is lost on restart). `GET /api/meta` shows which store, and whether Gemini and email are configured.

Frontend:

```bash
cd frontend
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm install && npm run dev   # http://localhost:3000
```

Tests (no network, Gemini and email stubbed):

```bash
cd backend && .venv/bin/python -m pytest -q
```

## Supabase hookup (teammate)

1. Create the project, run `supabase/schema.sql` in the SQL editor.
2. Create a **private** Storage bucket named `uploads`.
3. Put `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env` (never in the frontend).
4. `cd backend && .venv/bin/python -m scripts.seed` loads only the SIMULATED demo pool (sailings, pools, pool SMEs).
   It never touches `rule_cards` or `buyers` (the team loads those); `--with-reference` adds them, for a fresh project only.
   Re-run it on demo morning: pool and sailing dates are offsets from today (or `DEMO_DAY=YYYY-MM-DD`).

The live project already has the schema, 62 buyers and 55 rule cards loaded, with two extra buyer columns
(`evidence_type`, `match_strength`, mirrored in `schema.sql`). RLS is on: the backend uses the service-role key.

## Data hand-offs

- **Knowledge base:** drop the real `data/rule_cards.json` (format: PRD section 10), keep the seed `rule_id`s, re-run the seed.
  Malaysia export-side cards (P3) appear in Export AI automatically. Nothing is invented when cards are missing.
- **Buyers:** drop `data/buyers.json` (PRD 9.1 B format). `evidence_type` / `match_strength` are stored inside `evidence`.
  Until then `buyers.sample.json` (placeholder companies, tagged SAMPLE DATA on screen) is used.
- **Comtrade:** drop `data/comtrade_cache.json`. Until then `comtrade_cache.sample.json` holds only the PRD's HS 2103 sample values.

## iCloud note (this Mac)

`~/Documents` syncs to iCloud, which evicts `node_modules` and `.venv` files and makes builds hang. Both live in
`*.nosync` folders with a symlink (`frontend/node_modules -> node_modules.nosync`, `backend/.venv -> .venv.nosync`).
If `npm install` replaces the symlink with a real folder, move it back:
`rm -rf node_modules.nosync && mv node_modules node_modules.nosync && ln -s node_modules.nosync node_modules`.

## Deploy

- Render: root `backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`,
  health check `/health`, set `PYTHON_VERSION=3.11.x` and the env vars in `backend/.env.example`.
- cron-job.org: `GET https://<render-app>.onrender.com/health` every 10 minutes.
- Vercel: root `frontend`, env `NEXT_PUBLIC_API_URL=https://<render-app>.onrender.com`.
- Add the Vercel domain to `ALLOWED_ORIGINS` (preview `*.vercel.app` domains are allowed by regex).

## Demo notes

- "Use cached result" (top right) adds `?cached=true` to AI calls: the last stored `ai_runs` output for the same input is replayed.
- `DEMO_MODE=true` sends every email to `DEMO_INBOX` with `[DEMO → <company>]` in the subject. Real sending is disabled.
- Pool SMEs and sailings are SIMULATED; rates are INDICATIVE (USD 475 freight + 200 local per 20ft; LCL 1.8 m³ × USD 47.5).
