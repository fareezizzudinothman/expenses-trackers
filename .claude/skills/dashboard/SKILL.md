---
name: dashboard
description: Dashboard summary (KPIs, cash flow, spending pace, category, payment and budget charts). Use when changing dashboard queries, charts or chart colours.
---

- API `GET /api/dashboard?month=YYYY-MM` in `backend/src/routes/dashboard.js`; all sums use `amount_base`. `daily` covers the selected and previous month.
- UI `frontend/src/pages/Dashboard.jsx`: recharts for cash flow (columns) and spending pace (cumulative lines); plain HTML bars for category, payment method and budgets.
- The running month is compared with the same days of last month; a finished month with the whole previous month.
- Chart colours are `--chart-*` in `styles.css`: income blue, expense orange, separate light/dark steps. They do not follow the accent. Check colour-blind safety before changing them.
- `ChartCard` gives every recharts chart a legend and a table view; keep both for new charts.
- Never pass a function that returns a promise straight to `useEffect` (it blanks the app on unmount); wrap it: `useEffect(() => { load(); }, [])`.
