const router = require('express').Router();
const pool = require('../db');

router.get('/', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM categories WHERE user_id=$1 ORDER BY type, name', [req.user.id]);
  res.json(rows);
});

function clean(b) {
  return {
    name: String(b.name || '').trim().slice(0, 60),
    type: b.type === 'income' ? 'income' : 'expense',
    icon: String(b.icon || '📦').slice(0, 8),
    color: /^#[0-9a-fA-F]{6}$/.test(b.color || '') ? b.color : '#6b7280',
  };
}

router.post('/', async (req, res) => {
  const c = clean(req.body);
  if (!c.name) return res.status(400).json({ error: 'server_error' });
  try {
    const { rows } = await pool.query(
      'INSERT INTO categories(user_id,name,type,icon,color) VALUES($1,$2,$3,$4,$5) RETURNING *',
      [req.user.id, c.name, c.type, c.icon, c.color]);
    res.json(rows[0]);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'category_exists' });
    throw e;
  }
});

router.put('/:id', async (req, res) => {
  const c = clean(req.body);
  if (!c.name) return res.status(400).json({ error: 'server_error' });
  try {
    const { rows } = await pool.query(
      'UPDATE categories SET name=$3,type=$4,icon=$5,color=$6 WHERE id=$1 AND user_id=$2 RETURNING *',
      [req.params.id, req.user.id, c.name, c.type, c.icon, c.color]);
    rows[0] ? res.json(rows[0]) : res.status(404).json({ error: 'server_error' });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'category_exists' });
    throw e;
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM categories WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]);
    res.json({ ok: true });
  } catch (e) {
    if (e.code === '23503') return res.status(409).json({ error: 'in_use' });
    throw e;
  }
});

module.exports = router;
