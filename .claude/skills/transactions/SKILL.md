---
name: transactions
description: Income/expense transactions with multi-currency (frankfurter.app rates). Use when changing transaction CRUD, filters or currency conversion.
---

- Table `transactions` (003): original `amount`+`currency`, `rate_to_base`, `amount_base` (in user's base currency at save time).
- `backend/src/rates.js`: fetches historical rate for the tx date; manual `rate` in the request overrides it. Fails with `rate_unavailable` (502) if API unreachable.
- Changing base currency does NOT recompute old `amount_base`.
- UI: `frontend/src/pages/Transactions.jsx` (month/type/category/search filters).
- Editing keeps the saved rate; changing the currency or date clears it so a new one is fetched.
