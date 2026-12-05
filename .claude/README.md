# Claude Code setup for HalalShip

Project-scope skills live in `.claude/skills/` and load automatically in Claude Code when you open this repo. Nothing to install for those.

| Skill | Source (commit) | Use |
|---|---|---|
| `impeccable` | pbakaus/impeccable (`fd00b34`, v4.13.1) | Frontend design, critique, polish |
| `gemini-api-dev` | google-gemini/gemini-skills (`74ef0a6`) | Current Gemini SDK and model names |
| `supabase`, `supabase-postgres-best-practices` | supabase/agent-skills (`c9be0e9`) | Postgres, RLS, keys, migrations |
| `vercel-react-best-practices` | vercel-labs/agent-skills (`5a37a63`) | Next.js / React patterns |
| `webapp-testing` | anthropics/skills (`c82f95b`) | Drive the app in a browser with Playwright |
| `systematic-debugging`, `verification-before-completion` | obra/superpowers (`22f0b46`) | Debug methodically; check before saying done |

The skills were copied from those commits after reviewing their files. To update one, copy the newer folder over it.

## One-time setup after `git pull`

1. **Ponytail plugin**: `.claude/settings.json` registers its marketplace and enables it. Claude Code prompts you to install it when you trust this folder. If it doesn't, run in Claude Code:
   `/plugin marketplace add DietrichGebert/ponytail` then `/plugin install ponytail@ponytail`.
   It writes a local usage CSV to `~/.config/ponytail/band/`. Its optional webhook is off unless you set one.
2. **webapp-testing** needs Python Playwright and a browser:
   `pip install playwright && python -m playwright install chromium`
   (downloads Chromium into your user cache, about 150 MB).
3. **impeccable** downloads its engine binary (SHA-256 checked against `skills/impeccable/scripts/engine-checksums.txt`) from the project's GitHub releases on first use. Run `/impeccable init` once to write `PRODUCT.md` for the project.
