const router = require('express').Router();
const pool = require('../db');
const getRate = require('../rates');
const { today } = require('../recurring');

const { payment } = require('../payments');
const MAX_PHOTOS = 5;

async function build(userId, b) {
  const amount = Number(b.amount);
  const currency = String(b.currency || '').toUpperCase();
  if (!(amount > 0) || !/^[A-Z]{3}$/.test(currency) || !/^\d{4}-\d{2}-\d{2}$/.test(b.tx_date || ''))
    throw Object.assign(new Error('server_error'), { status: 400 });
  const cat = await pool.query('SELECT type FROM categories WHERE id=$1 AND user_id=$2', [b.category_id, userId]);
  if (!cat.rowCount) throw Object.assign(new Error('server_error'), { status: 400 });
  const base = (await pool.query('SELECT base_currency FROM users WHERE id=$1', [userId])).rows[0].base_currency.trim();
  let rate = Number(b.rate);
  if (!(rate > 0)) {
    try { rate = await getRate(currency, base, b.tx_date); }
    catch { throw Object.assign(new Error('rate_unavailable'), { status: 502 }); }
  }
  return [cat.rows[0].type, b.category_id, amount, currency, rate, Math.round(amount * rate * 100) / 100,
    b.tx_date, String(b.note || '').slice(0, 500), payment(b.payment_method, 'cash')];
}

// receipt_ids: the photos of this transaction in order. Photos left out are deleted; undefined leaves them as they are.
async function setReceipts(userId, txId, ids) {
  if (!Array.isArray(ids)) return;
  ids = [...new Set(ids.map(Number).filter((n) => n > 0))].slice(0, MAX_PHOTOS);
  await pool.query('DELETE FROM receipts WHERE transaction_id=$1 AND user_id=$2 AND NOT (id = ANY($3::int[]))', [txId, userId, ids]);
  for (const [i, id] of ids.entries())
    await pool.query('UPDATE receipts SET transaction_id=$1, position=$2 WHERE id=$3 AND user_id=$4 AND (transaction_id IS NULL OR transaction_id=$1)', [txId, i, id, userId]);
}

const SELECT = `SELECT t.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
    COALESCE((SELECT array_agg(rc.id ORDER BY rc.position, rc.id) FROM receipts rc WHERE rc.transaction_id=t.id), '{}') AS receipt_ids,
    r.total_payments, r.paid_before + (SELECT COALESCE(SUM(x.covers),0) FROM transactions x WHERE x.recurring_id=r.id AND x.recurring_month<=t.recurring_month)::int AS payment_no
  FROM transactions t JOIN categories c ON c.id=t.category_id LEFT JOIN recurring r ON r.id=t.recurring_id`;

router.get('/', async (req, res) => {
  const { month, type, category_id, q } = req.query;
  const p = [req.user.id]; let w = 'WHERE t.user_id=$1', order = '';
  if (/^\d{4}-\d{2}$/.test(month || '')) {
    p.push(month + '-01');
    const from = `$${p.length}::date`;
    // The current month also lists earlier fixed items that are still waiting to be paid, at the top.
    const late = `(NOT t.paid AND t.tx_date < ${from})`;
    const inMonth = `(t.tx_date >= ${from} AND t.tx_date < ${from} + interval '1 month')`;
    if (month === today().slice(0, 7)) { w += ` AND (${inMonth} OR ${late})`; order = `${late} DESC, `; }
    else w += ` AND ${inMonth}`;
  }
  if (['income', 'expense'].includes(type)) { p.push(type); w += ` AND t.type=$${p.length}`; }
  if (category_id) { p.push(category_id); w += ` AND t.category_id=$${p.length}`; }
  if (q) { p.push(`%${q}%`); w += ` AND t.note ILIKE $${p.length}`; }
  const { rows } = await pool.query(`${SELECT} ${w} ORDER BY ${order}t.tx_date DESC, t.id DESC LIMIT 1000`, p);
  res.json(rows);
});

// Fixed expenses that belong to a month (by the month they are for, not the day they were paid), paid or not.
router.get('/fixed-status', async (req, res) => {
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : today().slice(0, 7);
  const { rows } = await pool.query(
    `SELECT t.id, t.note, t.amount, t.currency, t.amount_base, t.paid, t.tx_date, c.icon AS category_icon
     FROM transactions t JOIN categories c ON c.id=t.category_id
     WHERE t.user_id=$1 AND t.type='expense' AND t.recurring_id IS NOT NULL AND t.recurring_month=$2
     ORDER BY t.paid, t.tx_date, t.id`, [req.user.id, month]);
  res.json(rows);
});

router.post('/', async (req, res) => {
  try {
    const v = await build(req.user.id, req.body);
    const { rows } = await pool.query(
      `INSERT INTO transactions(user_id,type,category_id,amount,currency,rate_to_base,amount_base,tx_date,note,payment_method)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`, [req.user.id, ...v]);
    await setReceipts(req.user.id, rows[0].id, req.body.receipt_ids);
    res.json(rows[0]);
  } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); throw e; }
});

router.put('/:id', async (req, res) => {
  try {
    const v = await build(req.user.id, req.body);
    const r = await pool.query(
      `UPDATE transactions SET type=$3,category_id=$4,amount=$5,currency=$6,rate_to_base=$7,amount_base=$8,tx_date=$9,note=$10,payment_method=$11,paid=COALESCE($12,paid)
       WHERE id=$1 AND user_id=$2`, [req.params.id, req.user.id, ...v, typeof req.body.paid === 'boolean' ? req.body.paid : null]);
    if (!r.rowCount) return res.status(404).json({ error: 'server_error' });
    await setReceipts(req.user.id, Number(req.params.id), req.body.receipt_ids);
    res.json({ ok: true });
  } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); throw e; }
});

// Marks a fixed item as paid today, so it counts in the month whose money paid for it.
router.put('/:id/pay', async (req, res) => {
  const r = await pool.query(
    `UPDATE transactions SET paid=TRUE, tx_date=$3
     WHERE id=$1 AND user_id=$2 AND NOT paid`, [req.params.id, req.user.id, today()]);
  r.rowCount ? res.json({ ok: true }) : res.status(404).json({ error: 'server_error' });
});

router.delete('/:id', async (req, res) => {
  await pool.query('DELETE FROM transactions WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]);
  res.json({ ok: true });
});

module.exports = router;
module.exports.build = build;
