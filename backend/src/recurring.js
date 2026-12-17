// Creates the monthly "not paid yet" transactions for fixed items.
const pool = require('./db');
const getRate = require('./rates');

const TZ = process.env.APP_TZ || 'Asia/Kuala_Lumpur';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
const addMonth = (m, n) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7);
};
// Day 31 becomes the last day in shorter months.
const dueDate = (month, day) => {
  const [y, mo] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return `${month}-${String(Math.min(day, last)).padStart(2, '0')}`;
};
const rateFor = (from, to, date) => { const now = today(); return getRate(from.trim(), to.trim(), date > now ? now : date); };
const toBase = (amount, rate) => Math.round(Number(amount) * rate * 100) / 100;

async function generateOne(id) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = (await client.query(
      `SELECT r.*, u.base_currency FROM recurring r JOIN users u ON u.id=r.user_id
       WHERE r.id=$1 AND r.active FOR UPDATE OF r`, [id])).rows[0];
    if (r) {
      const now = today().slice(0, 7);
      let count = r.paid_before + (await client.query(
        'SELECT COALESCE(SUM(covers),0)::int AS n FROM transactions WHERE recurring_id=$1', [id])).rows[0].n;
      for (let m = addMonth(r.last_month, 1); m <= now; m = addMonth(m, 1)) {
        if (r.total_payments && count >= r.total_payments) break;
        const date = dueDate(m, r.due_day);
        const rate = await rateFor(r.currency, r.base_currency, date);
        const ins = await client.query(
          `INSERT INTO transactions(user_id,type,category_id,amount,currency,rate_to_base,amount_base,tx_date,note,payment_method,paid,recurring_id,recurring_month)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,FALSE,$11,$12) ON CONFLICT (recurring_id, recurring_month) DO NOTHING`,
          [r.user_id, r.type, r.category_id, r.amount, r.currency, rate, toBase(r.amount, rate), date, r.name, r.payment_method, id, m]);
        count += ins.rowCount;
        await client.query('UPDATE recurring SET last_month=$2 WHERE id=$1', [id, m]);
      }
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// One failing item (for example no exchange rate) must not stop the others; it is retried next run.
async function generateAll() {
  const { rows } = await pool.query('SELECT id FROM recurring WHERE active AND last_month < $1', [today().slice(0, 7)]);
  for (const { id } of rows) {
    try { await generateOne(id); } catch (e) { console.error('fixed item', id, e.message); }
  }
}

module.exports = { generateAll, generateOne, today, addMonth, dueDate, rateFor, toBase };
