# Expenses Trackers

Expense tracker web app (desktop dashboard) and installable PWA (smartphone).

## Stack
- Frontend: React (Vite), PWA, BM/English, light/dark + accent themes
- Backend: Node.js API
- Database: PostgreSQL
- Web server: nginx — port **1001** (host and container)
- Postgres: default 5432 in container, published on host **8001**
- Docker / docker compose

## Folder layout
```
database/
  connection/   DB connection files (gitignored, only *.example committed)
  script/       SQL schema / queries (dbcore)
  migration/    Backup dumps created from the frontend (gitignored)
.claude/skills/ One skill per feature
```

## Getting started
1. `cp .env.example .env` and `cp database/connection/db.env.example database/connection/db.env`, then edit values.
2. `docker compose up -d --build`
3. Open http://localhost:1001

## Roadmap (MVP)
1. Auth (username + password) and dashboard
2. Income / expense CRUD (multi-currency)
3. Categories and budgets
4. Backup (pg_dump for server migration) and data import/export (CSV)

## Git workflow
`main` is stable. Every feature gets its own branch (`feature/<name>`), commits, and a skill in `.claude/skills/<name>/`.
