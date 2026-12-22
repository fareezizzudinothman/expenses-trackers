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
