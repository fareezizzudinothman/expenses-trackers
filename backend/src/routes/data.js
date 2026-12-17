// Per-user CSV export / import of transactions.
const router = require('express').Router();
const pool = require('../db');
const { build } = require('./transactions');

const HEAD = ['date', 'type', 'category', 'amount', 'currency', 'note', 'payment_method', 'paid'];
const esc = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some((x) => x !== '')) rows.push(row);
  return rows;
}

router.get('/export', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT t.tx_date, t.type, c.name AS category, t.amount, t.currency, t.note, t.payment_method, t.paid
     FROM transactions t JOIN categories c ON c.id=t.category_id WHERE t.user_id=$1 ORDER BY t.tx_date, t.id`, [req.user.id]);
  const csv = [HEAD.join(','), ...rows.map((r) => [r.tx_date, r.type, r.category, r.amount, r.currency.trim(), r.note, r.payment_method, r.paid ? 'yes' : 'no'].map(esc).join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="transactions.csv"');
  res.send('﻿' + csv);
});

router.post('/import', async (req, res) => {
  if (typeof req.body !== 'string') return res.status(400).json({ error: 'server_error' });
  const rows = parseCsv(req.body);
  const head = rows.shift()?.map((h) => h.trim().toLowerCase()) || [];
  if (!['date', 'type', 'category', 'amount'].every((h) => head.includes(h))) return res.status(400).json({ error: 'server_error' });
  if (rows.length > 2000) return res.status(400).json({ error: 'server_error' });
  const base = (await pool.query('SELECT base_currency FROM users WHERE id=$1', [req.user.id])).rows[0].base_currency.trim();
  const catIds = new Map();
  let imported = 0; const failed = [];
  for (const [i, r] of rows.entries()) {
    const o = Object.fromEntries(head.map((h, k) => [h, (r[k] ?? '').trim()]));
    try {
      const type = o.type.toLowerCase() === 'income' ? 'income' : 'expense';
      const key = type + '|' + o.category.toLowerCase();
      if (!catIds.has(key)) {
        const found = await pool.query('SELECT id FROM categories WHERE user_id=$1 AND type=$2 AND lower(name)=lower($3)', [req.user.id, type, o.category]);
        const id = found.rows[0]?.id || (await pool.query(
          'INSERT INTO categories(user_id,name,type) VALUES($1,$2,$3) RETURNING id', [req.user.id, o.category.slice(0, 60) || 'Other', type])).rows[0].id;
        catIds.set(key, id);
      }
      const v = await build(req.user.id, { category_id: catIds.get(key), amount: o.amount, currency: o.currency || base,
        tx_date: o.date.slice(0, 10), note: o.note, payment_method: o.payment_method });
      await pool.query(
        `INSERT INTO transactions(user_id,type,category_id,amount,currency,rate_to_base,amount_base,tx_date,note,payment_method,paid)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`, [req.user.id, ...v, (o.paid || '').toLowerCase() !== 'no']);
      imported++;
    } catch { failed.push(i + 2); }
  }
  res.json({ imported, failed });
});

module.exports = router;
