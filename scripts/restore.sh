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
docker compose up -d
echo "Restore complete."
