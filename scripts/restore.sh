#!/usr/bin/env bash
# Restore a dump (from database/migration/) into the running postgres container.
# Usage: ./scripts/restore.sh database/migration/backup_YYYYMMDD_HHMMSS.sql
set -euo pipefail
cd "$(dirname "$0")/.."
FILE="${1:?usage: $0 <dump.sql>}"
set -a; source database/connection/db.env; set +a
docker compose up -d postgres
until docker compose exec -T postgres pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; do sleep 1; done
docker compose stop api >/dev/null 2>&1 || true
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" < "$FILE"
# Dumps made before the tables moved out of "public" restore into public: move them into the app schema.
SCHEMA="${POSTGRES_SCHEMA:-expenses_trackers}"
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<SQL
DO \$\$ DECLARE r record; BEGIN
  IF to_regclass('public.users') IS NULL THEN RETURN; END IF;
  EXECUTE 'DROP SCHEMA IF EXISTS $SCHEMA CASCADE';
  EXECUTE 'CREATE SCHEMA $SCHEMA';
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
    EXECUTE format('ALTER TABLE public.%I SET SCHEMA $SCHEMA', r.tablename); END LOOP;
  FOR r IN SELECT sequencename FROM pg_sequences WHERE schemaname='public' LOOP
    EXECUTE format('ALTER SEQUENCE public.%I SET SCHEMA $SCHEMA', r.sequencename); END LOOP;
END \$\$;
SQL
docker compose up -d
echo "Restore complete."
