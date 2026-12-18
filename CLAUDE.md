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
- SQL schema/queries go in `database/script/`; backup dumps go in `database/migration/`.
- Multi-currency: each transaction stores its own currency.
- Auth: username + password only (no Google, no email).
- Backup button = pg_dump into `database/migration/` (for server migration). Import/export of data (CSV) is a separate feature.
- Transactions have a `paid` flag. Unpaid ones must never count in totals or budgets.
- `ANTHROPIC_API_KEY` lives only in `.env` (never in the DB, code or this file).
- Do not put sensitive data in this file.
