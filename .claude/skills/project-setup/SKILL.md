---
name: project-setup
description: Run, rebuild and reset the expenses-trackers Docker stack (nginx 1001, postgres 8001). Use when starting/stopping the app or setting up env files.
---

1. Ensure `.env` and `database/connection/db.env` exist (copy from the `*.example` files).
2. Start: `docker compose up -d --build`
3. Stop: `docker compose down` (add `-v` only to wipe the database).
4. App: http://localhost:1001 — Postgres from host: port 8001.
