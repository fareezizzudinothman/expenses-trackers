---
name: prod-migration
description: Moving the app's data to a production server without dummy/test data (export_clean.sh + import_production.sh in database/script/migration). Use when going live, changing what counts as dummy data, or debugging the import.
---

- Folder `database/script/migration/` (NOT applied as migrations: migrate.js only reads top-level `database/script/*.sql`).
- `remove_dummy.sql`: rules for what stays behind: `zz_` users, rows with "(dummy)" in `transactions.note` / `recurring.name` (and transactions created by dummy fixed items), ALL budgets, receipts with no transaction. Change rules here only.
- `export_clean.sh` (dev): pg_dump of the app schema into temp DB `export_clean_tmp`, runs remove_dummy.sql, refuses if any "(dummy)" left, dumps to `database/migration/production_<ts>.sql` (`--no-owner --no-privileges`, gitignored), prints counts, drops the temp DB. Live DB untouched.
- `import_production.sh <file> [--yes]` (prod, repo folder): refuses files with "(dummy)" or no `CREATE SCHEMA`; asks to type REPLACE; backs up to `before_import_<ts>.sql`; stops api; drops prod schema (and the file's schema) CASCADE; loads; renames schema to prod's `POSTGRES_SCHEMA` if different; sets DB search_path; starts everything; prints counts. schema_migrations comes along, so the API applies no migrations twice.
- Prod may use its own POSTGRES_USER/DB/SCHEMA/password and JWT_SECRET (users log in again; passwords are the same).
- Test it against a throwaway compose project (copy repo, strip `container_name`, other ports, `COMPOSE_PROJECT_NAME`), never against the live stack.
- `export_full_dump.sh` (dev): runs export_clean.sh, then wraps the clean dump into `expensestracker_full_<ts>.sql` for an EXISTING external Postgres. psql-only file: header uses `\if :{?pw}` (password required, never stored), `:user`/`:db` defaults iprexpensestrackers/pdb, `\gexec` to create role/database if missing and set the password, `\connect :"db"`, `DROP SCHEMA ... CASCADE`, the dump body (pg_dump `\restrict` lines removed for older psql), then ownership of db/schema/tables/sequences to the user and `search_path`. Tested on Postgres 13 and 16, re-runnable.
- `export_schema_dump.sh` (dev): schema-only dumps for an existing database + user. Uses `PGDUMP_EXTRA=--column-inserts export_clean.sh` (export_clean passes PGDUMP_EXTRA to the final pg_dump), prepends `DROP SCHEMA IF EXISTS ... CASCADE`, strips `\restrict`; also writes a `--schema-only` structure file. No OWNER/GRANT/role statements, no psql meta-commands. Tested as a non-superuser database owner.
