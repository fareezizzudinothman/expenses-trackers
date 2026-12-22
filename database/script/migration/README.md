# Move the app to production (without dummy data)

1. **Here (dev):** `database/script/migration/export_clean.sh`
   → `database/migration/production_<time>.sql` with your real data only. Rules for what is dummy: `remove_dummy.sql`
   (anything named "(dummy)", `zz_` test users, all budgets, unsaved receipt photos).
2. **Copy the file** to the server privately, e.g. `scp database/migration/production_<time>.sql server:~/expenses-trackers/database/migration/`
3. **Production server:** clone the repo, create `.env` and `database/connection/db.env` (own strong password,
   own `JWT_SECRET`), `docker compose up -d --build`, then
   `database/script/migration/import_production.sh database/migration/production_<time>.sql`
   This replaces all app data there (a backup is made first) and restarts the app.

The `.sql` files are git-ignored (they hold personal data). Files in this folder are not run as migrations:
the API only applies `database/script/*.sql` at the top level.

## Your own Postgres server (already running, not this app's container)

1. **Here:** `database/script/migration/export_full_dump.sh` → `database/migration/expensestracker_full_<time>.sql`
   (same dummy rules). One file that creates the login user, the database, schema `expenses_trackers`, tables and data.
   It contains no password.
2. Copy it to the server privately, then restore as a superuser:
   ```
   psql -h <server> -U postgres -v pw='<new strong password>' -f expensestracker_full_<time>.sql
   ```
   Optional names: `-v user=<login> -v db=<database>` (default `iprexpensestrackers` / `pdb`).
   Existing user/database are kept (password updated); the `expenses_trackers` schema is replaced. Postgres 12+ (tested 13 and 16).
3. Point the app at it in `database/connection/db.env`: `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`,
   `POSTGRES_DB`, `POSTGRES_SCHEMA=expenses_trackers`.

## Schema only (existing database and user on the server)

`database/script/migration/export_schema_dump.sh` writes two files to `database/migration/`:
- `expensestracker_schema_<time>.sql`: schema `expenses_trackers` + tables + data (no dummy data)
- `expensestracker_schema_structure_<time>.sql`: schema + tables, no data

No user/database is created; objects belong to whoever runs it. Plain SQL (INSERTs, no psql commands), so it also
runs in pgAdmin/DBeaver. Connect to the target database as the app's user and run it:
`psql -h <server> -U <user> -d <database> -f expensestracker_schema_<time>.sql`. It replaces the
`expenses_trackers` schema only. Then set `POSTGRES_SCHEMA=expenses_trackers` (and the other connection values) in `db.env`.
