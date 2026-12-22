#!/usr/bin/env bash
# Dump of ONLY the app schema, for restoring into an existing database with an existing user:
#   database/script/migration/export_schema_dump.sh
# Writes to database/migration/:
#   expensestracker_schema_<time>.sql            schema + tables + data (no dummy data, rules in remove_dummy.sql)
#   expensestracker_schema_structure_<time>.sql  schema + tables only, no data
# No user or database is created; objects belong to whoever restores. Plain SQL (INSERTs, no psql
# commands), so it runs in psql, pgAdmin, DBeaver... Restore while connected to the target database:
#   psql -h <server> -U <user> -d <database> -f expensestracker_schema_<time>.sql
set -euo pipefail
cd "$(dirname "$0")/../../.."
set -a; source database/connection/db.env; set +a
SCHEMA="${POSTGRES_SCHEMA:-expenses_trackers}"
TS=$(date +%Y%m%d_%H%M%S)
OUT="database/migration/expensestracker_schema_$TS.sql"
STRUCT="database/migration/expensestracker_schema_structure_$TS.sql"

header() { cat <<SQL
-- Expenses Tracker: schema "$SCHEMA" only ($1). Made $(date '+%Y-%m-%d %H:%M').
-- No user/database is created. Run it while connected to the target database, as the user the app will use:
--   psql -h <server> -U <user> -d <database> -f $(basename "$2")
-- REPLACES the "$SCHEMA" schema if it already exists. Nothing else in the database is touched.
-- App settings (database/connection/db.env): POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB, POSTGRES_HOST,
--   POSTGRES_PORT, POSTGRES_SCHEMA=$SCHEMA
DROP SCHEMA IF EXISTS $SCHEMA CASCADE;

SQL
}
# \restrict / \unrestrict are psql-only lines added by new pg_dump versions: remove them
plain() { grep -vE '^\\(un)?restrict '; }

PGDUMP_EXTRA="--column-inserts" database/script/migration/export_clean.sh | grep -v '^Written:'
CLEAN=$(ls -t database/migration/production_*.sql | head -1)
{ header "tables and data, no dummy data" "$OUT"; plain < "$CLEAN"; } > "$OUT"
rm -f "$CLEAN"
{ header "tables only, no data" "$STRUCT"
  docker compose exec -T postgres pg_dump --schema-only --no-owner --no-privileges -U "$POSTGRES_USER" -n "$SCHEMA" "$POSTGRES_DB" | plain; } > "$STRUCT"
echo "Written: $OUT ($(du -h "$OUT" | cut -f1))  <- with your data (personal: copy privately)"
echo "Written: $STRUCT ($(du -h "$STRUCT" | cut -f1))  <- tables only"
