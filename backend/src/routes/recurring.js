const router = require('express').Router();
const { payment } = require('../payments');
const pool = require('../db');
const { generateOne, today, addMonth, dueDate, rateFor, toBase } = require('../recurring');

const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });
const handle = (fn) => async (req, res) => {
  try { res.json(await fn(req)); } catch (e) {
    if (!e.status) throw e;
    res.status(e.status).json({ error: e.message });
  }
};

async function clean(userId, b) {
  const name = String(b.name || '').trim().slice(0, 80);
  const due = Number(b.due_day);
  const variable = b.variable === true; // amount changes each month: entered when paying
  const amount = variable ? 0 : Number(b.amount);
  const currency = String(b.currency || '').toUpperCase();
  if (!name || !(variable || amount > 0) || !/^[A-Z]{3}$/.test(currency) || !Number.isInteger(due) || due < 1 || due > 31) throw bad('server_error');
  const cat = (await pool.query('SELECT type FROM categories WHERE id=$1 AND user_id=$2', [Number(b.category_id) || 0, userId])).rows[0];
  if (!cat || (variable && cat.type !== 'expense')) throw bad('server_error');
  const total = b.total_payments && !variable ? Number(b.total_payments) : null;
  const before = total ? Number(b.paid_before) || 0 : 0;
  if (total !== null && !(Number.isInteger(total) && Number.isInteger(before) && total >= 1 && total <= 600 && before >= 0 && before < total)) throw bad('bad_installment');
  return { name, amount, variable, currency, due, category_id: Number(b.category_id), type: cat.type, total, before,
    pay: payment(b.payment_method, 'transfer') };
}

router.get('/', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.*, r.amount::float AS amount, c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
       r.paid_before + (SELECT COALESCE(SUM(t.covers),0) FROM transactions t WHERE t.recurring_id=r.id AND t.paid)::int AS paid_count,
       (SELECT MAX(t.tx_date) FROM transactions t WHERE t.recurring_id=r.id AND t.paid) AS last_paid
     FROM recurring r JOIN categories c ON c.id=r.category_id WHERE r.user_id=$1 ORDER BY r.active DESC, r.due_day, r.name`, [req.user.id]);
  res.json(rows);
});

router.post('/', handle(async (req) => {
  const c = await clean(req.user.id, req.body);
  const now = today().slice(0, 7);
  const last = req.body.start === 'next' ? now : addMonth(now, -1);
  const { rows } = await pool.query(
    `INSERT INTO recurring(user_id,category_id,name,type,amount,currency,payment_method,due_day,total_payments,paid_before,last_month,variable)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
    [req.user.id, c.category_id, c.name, c.type, c.amount, c.currency, c.pay, c.due, c.total, c.before, last, c.variable]);
  await generateOne(rows[0].id).catch((e) => console.error('fixed item', rows[0].id, e.message)); // the timer retries
  return rows[0];
}));

// A new amount applies to this month's unpaid entry and later months. Paid and older entries keep theirs.
router.put('/:id', handle(async (req) => {
  const c = await clean(req.user.id, req.body);
  const id = Number(req.params.id) || 0;
  const now = today().slice(0, 7);
  const base = (await pool.query('SELECT base_currency FROM users WHERE id=$1', [req.user.id])).rows[0].base_currency;
  const rate = await rateFor(c.currency, base, dueDate(now, c.due)).catch(() => { throw bad('rate_unavailable', 502); });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const own = await client.query('SELECT 1 FROM recurring WHERE id=$1 AND user_id=$2 FOR UPDATE', [id, req.user.id]);
    if (!own.rowCount) throw bad('server_error', 404);
    const made = (await client.query('SELECT COALESCE(SUM(covers),0)::int AS n FROM transactions WHERE recurring_id=$1', [id])).rows[0].n;
    if (c.total && c.before + made > c.total) throw bad('bad_installment');
    await client.query(
      `UPDATE recurring SET category_id=$2,name=$3,type=$4,amount=$5,currency=$6,payment_method=$7,due_day=$8,total_payments=$9,paid_before=$10,variable=$11 WHERE id=$1`,
      [id, c.category_id, c.name, c.type, c.amount, c.currency, c.pay, c.due, c.total, c.before, c.variable]);
    // A variable item keeps any amount already typed into this month's entry.
    await client.query(
      `UPDATE transactions SET category_id=$3,note=$4,type=$5,amount=CASE WHEN $12 THEN amount ELSE $6 END,currency=$7,payment_method=$8,tx_date=$9,rate_to_base=$10,
         amount_base=CASE WHEN $12 THEN round(amount*$10, 2) ELSE $11 END
       WHERE recurring_id=$1 AND recurring_month=$2 AND NOT paid`,
      [id, now, c.category_id, c.name, c.type, c.amount, c.currency, c.pay, dueDate(now, c.due), rate, toBase(c.amount, rate), c.variable]);
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  return { ok: true };
}));

// Pays off everything that is left in one transaction. It replaces entries that were not paid yet.
// last_month goes back to before those entries, so deleting the settlement brings them back.
router.post('/:id/settle', handle(async (req) => {
  const id = Number(req.params.id) || 0;
  const amount = Number(req.body.amount);
  if (!(amount > 0)) throw bad('server_error');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = (await client.query(
      `SELECT r.*, u.base_currency FROM recurring r JOIN users u ON u.id=r.user_id
       WHERE r.id=$1 AND r.user_id=$2 AND r.total_payments IS NOT NULL FOR UPDATE OF r`, [id, req.user.id])).rows[0];
    if (!r) throw bad('server_error', 404);
    const removed = await client.query('DELETE FROM transactions WHERE recurring_id=$1 AND NOT paid RETURNING recurring_month', [id]);
    const done = (await client.query('SELECT COALESCE(SUM(covers),0)::int AS n FROM transactions WHERE recurring_id=$1', [id])).rows[0].n;
    const left = r.total_payments - r.paid_before - done;
    if (left < 1) throw bad('already_settled', 409);
    const rate = await rateFor(r.currency, r.base_currency, today()).catch(() => { throw bad('rate_unavailable', 502); });
    await client.query(
      `INSERT INTO transactions(user_id,type,category_id,amount,currency,rate_to_base,amount_base,tx_date,note,payment_method,paid,recurring_id,covers)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE,$11,$12)`,
      [r.user_id, r.type, r.category_id, amount, r.currency, rate, toBase(amount, rate), today(), r.name, r.payment_method, id, left]);
    const oldest = removed.rows.map((x) => x.recurring_month).filter(Boolean).sort()[0];
    if (oldest) await client.query('UPDATE recurring SET last_month=$2 WHERE id=$1', [id, addMonth(oldest, -1)]);
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  return { ok: true };
}));

// Resuming starts from the current month; months that passed while paused are not filled in.
router.put('/:id/active', handle(async (req) => {
  const active = req.body.active === true;
  const r = await pool.query(
    `UPDATE recurring SET active=$3, last_month = CASE WHEN $3 AND NOT active THEN GREATEST(last_month, $4) ELSE last_month END
     WHERE id=$1 AND user_id=$2`, [Number(req.params.id) || 0, req.user.id, active, addMonth(today().slice(0, 7), -1)]);
  if (!r.rowCount) throw bad('server_error', 404);
  if (active) await generateOne(Number(req.params.id)).catch((e) => console.error('fixed item', e.message));
  return { ok: true };
}));

// Paid history stays in Transactions; entries that were never paid go away with the item.
router.delete('/:id', handle(async (req) => {
  const p = [Number(req.params.id) || 0, req.user.id];
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM transactions WHERE recurring_id=$1 AND user_id=$2 AND NOT paid', p);
    await client.query('DELETE FROM recurring WHERE id=$1 AND user_id=$2', p);
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  return { ok: true };
}));

module.exports = router;
