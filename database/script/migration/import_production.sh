#!/usr/bin/env bash
# Step 2 - run on the PRODUCTION server, inside the repo folder, after .env and database/connection/db.env exist:
#   database/script/migration/import_production.sh database/migration/production_YYYYMMDD_HHMMSS.sql [--yes]
# REPLACES all expenses-tracker data in production with the file. Current production data is backed up first
# to database/migration/before_import_*.sql. Production may use other user/database/schema names than dev.
set -euo pipefail
cd "$(dirname "$0")/../../.."
FILE="${1:?usage: $0 <production_*.sql> [--yes]}"
[ -f "$FILE" ] || { echo "File not found: $FILE"; exit 1; }
grep -qi '(dummy)' "$FILE" && { echo "Refusing: the file still has dummy rows. Make it with export_clean.sh."; exit 1; }
SRC=$(sed -n 's/^CREATE SCHEMA \([a-z0-9_]*\);$/\1/p' "$FILE" | head -1)
[ -n "$SRC" ] || { echo "Refusing: $FILE was not made by export_clean.sh (no schema found)."; exit 1; }
set -a; source database/connection/db.env; set +a
SCHEMA="${POSTGRES_SCHEMA:-expenses_trackers}"
sql() { docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d "$POSTGRES_DB" "$@"; }

if [ "${2:-}" != "--yes" ]; then
  read -r -p "This DELETES all app data in database '$POSTGRES_DB' (schema '$SCHEMA') and loads $FILE. Type REPLACE to continue: " ok
  [ "$ok" = REPLACE ] || { echo "Cancelled."; exit 1; }
fi

docker compose up -d postgres
until docker compose exec -T postgres pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; do sleep 1; done
docker compose stop api >/dev/null 2>&1 || true

BK="database/migration/before_import_$(date +%Y%m%d_%H%M%S).sql"
docker compose exec -T postgres pg_dump --no-owner -U "$POSTGRES_USER" "$POSTGRES_DB" > "$BK"
echo "Backup of current production data: $BK"

sql -c "DROP SCHEMA IF EXISTS $SCHEMA CASCADE" -c "DROP SCHEMA IF EXISTS $SRC CASCADE"
sql < "$FILE" >/dev/null
[ "$SRC" = "$SCHEMA" ] || sql -c "ALTER SCHEMA $SRC RENAME TO $SCHEMA"
sql -c "ALTER DATABASE $POSTGRES_DB SET search_path TO $SCHEMA"

docker compose up -d
echo "Loaded. Production now has:"
sql -c "SET search_path TO $SCHEMA" -c "SELECT 'users' AS data, count(*) FROM users UNION ALL
  SELECT 'transactions', count(*) FROM transactions UNION ALL SELECT 'receipt photos', count(*) FROM receipts UNION ALL
  SELECT 'fixed items', count(*) FROM recurring UNION ALL SELECT 'budgets', count(*) FROM budgets"
echo "Log in with your same username and password (everyone must log in again once)."
