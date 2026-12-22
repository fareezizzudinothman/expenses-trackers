# CLAUDE.md

Expenses tracker: React (Vite) PWA + Node.js API + PostgreSQL, behind nginx, all in Docker.

## Ports
- nginx: 1001 (host and container)
- backend api: 2001 (container)
- postgres: 5432 in container, 8001 on host

## Rules
- Never commit secrets. `.env` and `database/connection/*` are gitignored; commit only `*.example` files.
- Start from `main`; every feature uses a branch `feature/<name>`, commits, then push.
- Every feature adds a skill in `.claude/skills/<feature-name>/SKILL.md`.
- UI must support BM and English (language switch at top) and theme switching (light/dark + accent colours).
- SQL patches go in `database/script/`; backup dumps go in `database/migration/`.
- Database schema changes are managed manually through SQL patches. The application does not perform automatic database migrations or restores. Never add code that runs DDL, migrations or restores at startup or deploy. A feature needing a DB change must provide `database/script/NNN_name.sql`, a rollback `NNN_name.rollback.sql` where possible, and an explanation of the impact; the user runs it manually.
- Tables live in the Postgres schema named by `POSTGRES_SCHEMA` (default `expenses_trackers`), not `public`. The pool sets `search_path`, so SQL uses plain table names; never write `public.` in queries or patches.
- Multi-currency: each transaction stores its own currency.
- Auth: username + password only (no Google, no email).
- Dummy/test data must contain "(dummy)" in its name/note (test users start with `zz_`), so `database/script/migration/export_clean.sh` can leave it out when moving to production.
- Backup button = pg_dump into `database/migration/` (for server migration). Import/export of data (CSV) is a separate feature.
- Transactions have a `paid` flag. Unpaid ones must never count in totals or budgets.
- Variable expenses (`recurring.variable`): each month's entry starts with amount 0 and not paid; it can only be marked paid with an amount (`PUT /api/transactions/:id/pay {amount}`).
- When a feature changes how something works, update its "How it works" note in `frontend/src/help.js` (both languages).
- Do not put sensitive data in this file.

## Receipt scan (see `.claude/skills/receipt-scan/SKILL.md`)
- Photos live in the `receipts` table (BYTEA, part of backups); a transaction has up to 5, ordered by `position`. The API takes and returns `receipt_ids`.
- Two readers, chosen app-wide by an admin (`app_settings.receipt_reader`): `free` (Tesseract + sharp, `backend/src/receipts/free.js` + `parse.js`) and `claude` (`backend/src/receipts/claude.js`, official Anthropic SDK, model `claude-opus-5-5`).
- The AI reader must always fall back to the free reader on any error, and the UI must say which reader was used.
- `ANTHROPIC_API_KEY` lives only in `.env` (never in the DB, code, logs or this file). Never ask the user to paste it into chat.
- The amount must come from a Total / Grand Total / Jumlah line; cash given, change, tax and rounding lines are never the total. When only a guess is possible, return `total_guessed` so the form warns.
- A scan never overwrites what the user typed; a later photo may only improve fields an earlier scan filled.
- After changing the readers, re-test with real receipt photos (see the skill), not only synthetic ones.
