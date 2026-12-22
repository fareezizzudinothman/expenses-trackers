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
  script/       SQL patches (001-010 = current schema), run manually; script/migration/ = export/dump tools
  migration/    Backup dumps created from the frontend (gitignored)
.claude/skills/ One skill per feature
```

## Getting started
1. `cp .env.example .env` and `cp database/connection/db.env.example database/connection/db.env`, then edit values (set a strong `POSTGRES_PASSWORD`, e.g. `openssl rand -hex 16`). Tables are created in the schema `POSTGRES_SCHEMA` (default `expenses_trackers`).
2. `docker compose up -d postgres`, then create the tables yourself (the app never does it), either by restoring a
   schema dump (`database/script/migration/export_schema_dump.sh` output) or by running the patches in order:
   ```
   set -a; source database/connection/db.env; set +a
   docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "CREATE SCHEMA IF NOT EXISTS $POSTGRES_SCHEMA"
   for f in database/script/[0-9]*.sql; do
     docker compose exec -T -e PGOPTIONS="-c search_path=$POSTGRES_SCHEMA" postgres \
       psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" < "$f"
   done
   ```
3. `docker compose up -d --build`, then open http://localhost:1001

## Database management
**Database schema changes are managed manually through SQL patches. The application does not perform automatic database migrations or restores.**

- Nothing runs DDL at startup: no schema or table creation, no migrations, no restore.
- A feature that needs a database change ships a patch `database/script/NNN_name.sql` and, where possible, a rollback
  `database/script/NNN_name.rollback.sql`, with its impact explained. You run it yourself with psql against PostgreSQL
  (with `search_path` set to the app schema); deployment never runs it.
- Backups (Settings > Backup) and the dump tools in `database/script/migration/` only write files. Restoring them is done
  manually outside the application, e.g. `psql -h <server> -U <user> -d <database> -f <file>.sql`.

## Features
- Username + password login/register (first user is admin)
- Dashboard: totals, three rings in one row (spent vs saved, by category, fixed vs daily, with percentages), 6-month chart, spending pace, budgets, spending by category and payment method
- Side panel on every page (📋 tab on the right edge, with a count of bills due; drag it up or down to where you like it): upcoming this month with Mark paid, instalments, recent transactions; closes when you click outside it
- Variable expenses: monthly bills whose amount changes (electricity, water). Add them with the **Variable** tab in the transaction form (or on the Fixed page); each month they appear as "not paid yet" and the amount must be typed in before marking paid
- History: ‹ › month arrows, and a "Fixed & variable expenses this month" checklist (starts closed): not paid yet (last month, fixed, variable) and paid (fixed, variable, from last month). Click an item to tick it paid, click a paid one to undo
- Income/expense transactions, multi-currency (rates from frankfurter.app, manual override)
- Categories (icon, colour) and monthly budgets with progress
- Fixed monthly income, bills and instalments: added on the 1st as "not paid yet", with progress such as 2 / 10 paid, early settlement, and which month's salary paid for each
- Scan receipts: a photo fills in amount, date, shop and category; the photos stay with the transaction (see [Receipt scanning](#receipt-scanning))
- Payment methods: cash, debit card, credit card, QR Pay, e-wallet, ShopeePay, TikTok Pay, bank transfer
- Profile: change password, upload a photo or choose an avatar
- "How it works" notes on every page (shown on the first visit; ℹ️ next to the page title shows them again) and one-line hints in the Add form, checklist and side panel
- BM / English switch and light/dark + 5 accent colours (top bar)
- PWA: an Install button on phones (needs HTTPS when opened from another device)
- Backup (admin): pg_dump into `database/migration/` for server migration
- CSV import / export of transactions (Settings)

## Receipt scanning
**How to use**
1. Phone: tap the round 📷 **Scan** button in the middle of the bottom bar. Desktop or phone: **Transactions → + Add**, then **📷 Take photo** or **🖼️ Gallery**.
2. The form fills in **amount** (from the Total / Grand Total / Jumlah line), **date**, **shop name** (into Note), **currency** (when the receipt shows RM, S$, ...) and a **suggested category**.
3. Check the fields, choose the payment method and save. The photo is kept; 🧾 in the list opens it.
4. **Long receipt?** Add the next part as another photo (up to 5). All photos are read together as one receipt. If no Total line was found, the form warns that the amount is a guess.
5. Photos can also be added to, replaced on, or removed from any existing transaction (edit it).

**Two readers** (Settings → Receipt reader, admin only)
| | Free reader | AI reader (Claude) |
|---|---|---|
| Runs on | your server (Tesseract, English + Malay) | Anthropic API (photos are sent to Anthropic) |
| Cost | free | paid per receipt on your Anthropic API account |
| Best for | clear, flat receipts | faded, curled or crumpled receipts |
| Needs | nothing (built into the Docker image) | `ANTHROPIC_API_KEY=...` in `.env`, then `docker compose up -d` |

If the AI reader fails for any reason, the free reader is used and the form says so.

**Notes**
- Photos are shrunk in the browser (about 300 KB), stored in the database and included in backups, so they move with a server migration.
- Photos from forms that were never saved are deleted after a day.
- Fields you typed yourself are never overwritten by a scan; always check the result before saving.

## Migrate to another server
1. Settings > Backup > Create backup, download the `.sql` (or copy from `database/migration/`).
   To go live **without the dummy data**, make the file with `database/script/migration/export_schema_dump.sh` or `export_full_dump.sh` instead (see its README).
2. On the new server: clone repo, create `.env` and `database/connection/db.env`, start Postgres.
3. Restore the file manually with psql (e.g. `psql -h <server> -U <user> -d <database> -f <file>.sql`), then `docker compose up -d --build`.
   Old dumps from before the tables moved out of `public` restore into `public`: move the tables into the app schema by hand.

## Git workflow
`main` is stable. Every feature gets its own branch (`feature/<name>`), commits, and a skill in `.claude/skills/<name>/`.
