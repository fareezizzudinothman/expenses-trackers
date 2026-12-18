---
name: receipt-scan
description: Receipt photos on transactions and reading them (free Tesseract reader or Claude AI reader). Use when changing receipt upload, auto-fill, the readers or their setting.
---

- Photos: table `receipts` (008), JPEG in `data` (BYTEA, so backups include it), `transaction_id` NULL until saved; unsaved ones are deleted after a day by the API timer.
- The browser shrinks photos to 1600px JPEG (`frontend/src/receipt.js`); `POST /api/receipts {image, scan, with}` stores and, when `scan`, reads it together with the earlier photos `with` (ids, in order): a long receipt can be up to 5 photos. Transactions take `receipt_ids` (ordered; photos left out are deleted; omitted = unchanged) and list them as `receipt_ids`.
- Reader is app-wide: `app_settings.receipt_reader` = `free` | `claude`, changed by an admin in Settings (`/api/settings`).
- Free reader: `backend/src/receipts/free.js` prepares each photo with sharp (grey, 2x when small, CLAHE), runs tesseract `eng+msa` twice (`--psm 6` block, `--psm 11` sparse; results cached by photo hash) and `parse.js` picks fields: a "Total"-word line beats subtotal beats largest amount (`totalBy`; anything but a Total line sets `total_guessed` so the form warns). Shop name comes from header lines above the address, scored. Currency only when the receipt says so (RM, S$/Singapore...). Malaysian dates are day first.
- Form (`Transactions.jsx`): a later photo may overwrite fields an earlier scan filled (`auto` ref) but never what the user typed.
- Test with real photos: `scratchpad` copies of a stored receipt (`SELECT encode(data,'base64') FROM receipts`), then `docker compose exec api node` with `require('/app/src/receipts/free.js')([buffer], today)`.
- AI reader: `backend/src/receipts/claude.js`, official `@anthropic-ai/sdk`, model `claude-opus-5-5`, effort `low`, structured output (zod), server-side refusal fallbacks. Needs `ANTHROPIC_API_KEY` in `.env`. Any failure falls back to the free reader and the UI says so.
- Category: AI picks from the user's names; otherwise `category.js` uses past transactions with the same shop, then shop-name keywords.
