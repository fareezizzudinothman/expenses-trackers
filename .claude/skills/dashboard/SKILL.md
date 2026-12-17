---
name: dashboard
description: Dashboard summary (totals, 6-month chart, category breakdown, recent). Use when changing dashboard queries or charts.
---

- API `GET /api/dashboard?month=YYYY-MM` in `backend/src/routes/dashboard.js`; all sums use `amount_base`.
- UI `frontend/src/pages/Dashboard.jsx` using recharts; colours via CSS vars so charts follow the theme.
