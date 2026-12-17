---
name: csv-import-export
description: Per-user CSV export/import of transactions. Use when changing CSV format or import behaviour.
---

- `GET /api/data/export`; `POST /api/data/import` (body `text/csv`). Columns: date,type,category,amount,currency,note,payment_method,paid (yes/no; missing = yes).
- Import creates missing categories, fetches exchange rates per row, returns `{imported, failed: [line numbers]}`; max 2000 rows.
- Code: `backend/src/routes/data.js`; UI in `frontend/src/pages/Settings.jsx`.
