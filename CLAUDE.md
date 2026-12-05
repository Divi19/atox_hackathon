# Git Workflow Rules (HalalShip)

## Core rule
Never edit or commit directly on `main`. Every change, however small, starts on a new branch.
Do not open pull requests. Changes reach `main` only by a local merge after I confirm.

## The workflow: branch → change → test locally → confirm → merge to main

### 1. Branch (before touching any file)
1. Run `git status`. If there are uncommitted changes, stop and tell me.
2. `git checkout main` then `git pull`.
3. Create a new branch for the change:
   - New feature: `git checkout -b feature/<short-name>`
   - Bug fix: `git checkout -b fix/<short-name>`
   - Setup or tidy-up: `git checkout -b chore/<short-name>`
4. `git push -u origin <branch-name>` immediately, before making changes, so the work is visible on GitHub from the start.
5. Tell me the branch name before making changes.

### 2. Change
- Commit in small, logical steps with clear present-tense messages (e.g. "Add session history table", "Fix export CSV encoding").
- Push to the branch regularly, not only at the end.
- Never commit `.env`, `.env.local`, API keys, Supabase keys, model weights, or datasets.
- If a new environment variable is needed, add its name (no value) to the relevant `.env.example`.

### 3. Test locally (required before any merge)
Run these and report the results to me:
- Frontend (from `frontend/`): `npm run lint`, `npx tsc --noEmit`, `npm run build`.
- Backend: there is no automated lint or test suite yet. At minimum, start the server (`uvicorn app.main:app --reload` from `backend/`) and manually exercise the endpoint(s) the change touches.
- Run the app locally (`npm run dev` in `frontend/`) and give me the URL. If it is not on port 3000, say which port it is on.
- Remind me to test the feature in the browser, including sign-in and History if the change touches Supabase.

### 4. Confirm
Do NOT merge until I explicitly say "tested, merge it". Passing checks alone is not confirmation.

### 5. Merge to main (only after my confirmation)
1. `git checkout main`
2. `git pull`
3. `git merge <branch-name>` (local merge; no pull request)
4. If there are conflicts, stop and show them to me. Do not resolve them silently.
5. `git push`
6. `git branch -d <branch-name>` deletes the local copy only. Leave the remote branch on GitHub (never `git push origin --delete`); it is the visible footprint of the work.

## Never do
- Open a pull request
- `git push --force` to main
- Commit, merge, or push to main without my confirmation
- Skip the local tests above
- Print, log, or commit secret values
