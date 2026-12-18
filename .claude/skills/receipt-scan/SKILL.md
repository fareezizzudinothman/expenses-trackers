---
name: receipt-scan
description: Receipt photos on transactions and reading them (free Tesseract reader or Claude AI reader). Use when changing receipt upload, auto-fill, the readers or their setting.
---

- Photos: table `receipts` (008), JPEG in `data` (BYTEA, so backups include it), `transaction_id` NULL until saved; unsaved ones are deleted after a day by the API timer.
- The browser shrinks photos to 1600px JPEG (`frontend/src/receipt.js`); `POST /api/receipts {image, scan}` stores and, when `scan`, reads it. Transactions take `receipt_id` (number attaches/replaces, null removes).
- Reader is app-wide: `app_settings.receipt_reader` = `free` | `claude`, changed by an admin in Settings (`/api/settings`).
- Free reader: `backend/src/receipts/free.js` (tesseract `eng+msa`) + `parse.js` (total/date/merchant rules; Malaysian dates are day first).
- AI reader: `backend/src/receipts/claude.js`, official `@anthropic-ai/sdk`, model `claude-opus-5-5`, effort `low`, structured output (zod), server-side refusal fallbacks. Needs `ANTHROPIC_API_KEY` in `.env`. Any failure falls back to the free reader and the UI says so.
- Category: AI picks from the user's names; otherwise `category.js` uses past transactions with the same shop, then shop-name keywords.
