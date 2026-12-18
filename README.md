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

## Features
- Username + password login/register (first user is admin)
- Dashboard: totals, 6-month chart, spending by category, recent transactions
- Income/expense transactions, multi-currency (rates from frankfurter.app, manual override)
- Categories (icon, colour) and monthly budgets with progress
- Fixed monthly income, bills and instalments: added on the 1st as "not paid yet", with progress such as 2 / 10 paid, early settlement, and which month's salary paid for each
- Scan receipts: photo fills in amount, date, shop and category; the photo stays with the transaction. Long receipts: up to 5 photos, read together.
- Payment methods: cash, debit card, credit card, QR Pay, e-wallet, ShopeePay, TikTok Pay, bank transfer. Free reader (Tesseract, on your server) or AI reader (Claude, needs `ANTHROPIC_API_KEY` in `.env`), chosen in Settings
- Profile: change password, upload a photo or choose an avatar
- BM / English switch and light/dark + 5 accent colours (top bar)
- PWA: an Install button on phones (needs HTTPS when opened from another device)
- Backup (admin): pg_dump into `database/migration/` for server migration
- CSV import / export of transactions (Settings)

## Migrate to another server
1. Settings > Backup > Create backup, download the `.sql` (or copy from `database/migration/`).
2. On the new server: clone repo, create `.env` and `database/connection/db.env`, `docker compose up -d --build`.
3. `./scripts/restore.sh database/migration/<file>.sql`

## Git workflow
`main` is stable. Every feature gets its own branch (`feature/<name>`), commits, and a skill in `.claude/skills/<name>/`.
