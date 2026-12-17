const router = require('express').Router();
const pool = require('../db');

// Monthly budget per expense category, with spent amount for the given month (base currency).
router.get('/', async (req, res) => {
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : new Date().toISOString().slice(0, 7);
  const { rows } = await pool.query(
    `SELECT b.id, b.category_id, b.amount::float AS amount, c.name, c.icon, c.color,
       COALESCE((SELECT SUM(t.amount_base) FROM transactions t WHERE t.user_id=b.user_id AND t.category_id=b.category_id
         AND t.paid AND t.type='expense' AND t.tx_date >= $2::date AND t.tx_date < $2::date + interval '1 month'),0)::float AS spent
     FROM budgets b JOIN categories c ON c.id=b.category_id WHERE b.user_id=$1 ORDER BY c.name`, [req.user.id, month + '-01']);
  res.json(rows);
});

router.put('/', async (req, res) => {
  const amount = Number(req.body.amount);
  if (!(amount > 0)) return res.status(400).json({ error: 'server_error' });
  const cat = await pool.query("SELECT 1 FROM categories WHERE id=$1 AND user_id=$2 AND type='expense'", [req.body.category_id, req.user.id]);
  if (!cat.rowCount) return res.status(400).json({ error: 'server_error' });
  await pool.query(
    `INSERT INTO budgets(user_id,category_id,amount) VALUES($1,$2,$3)
     ON CONFLICT (user_id,category_id) DO UPDATE SET amount=EXCLUDED.amount`, [req.user.id, req.body.category_id, amount]);
  res.json({ ok: true });
});

router.delete('/:id', async (req, res) => {
  await pool.query('DELETE FROM budgets WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]);
  res.json({ ok: true });
});

module.exports = router;
