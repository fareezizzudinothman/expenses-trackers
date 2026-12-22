---
name: docker-infra
description: Docker infrastructure of expenses-trackers (nginx, api, postgres). Use when changing compose, nginx routing, ports, or the DB connection.
---

- `docker-compose.yml`: nginx (1001:1001), api (internal 2001), postgres (8001:5432, volume `pgdata`).
- nginx serves static files from `nginx/html` and proxies `/api/` to `api:2001` (`nginx/nginx.conf`).
- Credentials: `database/connection/db.env` (gitignored) + `.env`. Only `*.example` are committed. DB user/name/schema/password changes: see the `database-config` skill.
- SQL in `database/script/*.sql` is never run automatically (not mounted into any container). The user applies patches manually with psql.
- `database/migration` is mounted into the api at `/app/migration` (backup dumps; api image includes `pg_dump`).
- Health check: `curl localhost:1001/api/health`.
