const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const express = require('express');
const pool = require('./db');
const { seedCategories } = require('./seed');

const SECRET = process.env.JWT_SECRET;
if (!SECRET) throw new Error('JWT_SECRET is required');

const publicUser = (u) => ({
  id: u.id, username: u.username, is_admin: u.is_admin,
  base_currency: u.base_currency, language: u.language,
  theme_mode: u.theme_mode, theme_accent: u.theme_accent, avatar: u.avatar,
});

function requireAuth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : req.query.token;
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'unauthorized' });
  }
}

// Checked in the DB, not the token: a token outlives a role change or a deleted account.
async function requireAdmin(req, res, next) {
  const { rows } = await pool.query('SELECT is_admin FROM users WHERE id=$1', [req.user.id]);
  if (!rows[0]?.is_admin) return res.status(403).json({ error: 'forbidden' });
  next();
}

const sign = (u) => jwt.sign({ id: u.id, is_admin: u.is_admin }, SECRET, { expiresIn: '30d' });

const validAvatar = (a) => a === '' || /^emoji:[^\s<>]{1,16}$/u.test(a)
  || (a.length <= 300000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(a));

const router = express.Router();

router.post('/register', async (req, res) => {
  const username = String(req.body.username || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!/^[a-z0-9_.-]{3,30}$/.test(username)) return res.status(400).json({ error: 'invalid_username' });
  if (password.length < 6) return res.status(400).json({ error: 'weak_password' });
  const exists = await pool.query('SELECT 1 FROM users WHERE username=$1', [username]);
  if (exists.rowCount) return res.status(409).json({ error: 'username_taken' });
  const first = (await pool.query('SELECT COUNT(*)::int AS n FROM users')).rows[0].n === 0;
  const hash = await bcrypt.hash(password, 10);
  const { rows } = await pool.query(
    `INSERT INTO users(username,password_hash,is_admin,language,theme_mode,theme_accent) VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
    [username, hash, first,
     // keep what was picked on the login page
     ['en', 'ms'].includes(req.body.language) ? req.body.language : 'en',
     ['light', 'dark'].includes(req.body.theme_mode) ? req.body.theme_mode : 'light',
     ['blue', 'green', 'purple', 'orange', 'red'].includes(req.body.theme_accent) ? req.body.theme_accent : 'blue']);
  await seedCategories(rows[0].id);
  res.json({ token: sign(rows[0]), user: publicUser(rows[0]) });
});

router.post('/login', async (req, res) => {
  const username = String(req.body.username || '').trim().toLowerCase();
  const { rows } = await pool.query('SELECT * FROM users WHERE username=$1', [username]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.password_hash)))
    return res.status(401).json({ error: 'invalid_credentials' });
  res.json({ token: sign(u), user: publicUser(u) });
});

router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
  if (!rows[0]) return res.status(401).json({ error: 'unauthorized' });
  res.json(publicUser(rows[0]));
});

router.put('/me', requireAuth, async (req, res) => {
  const { language, theme_mode, theme_accent, base_currency, avatar } = req.body;
  if (avatar !== undefined && !(typeof avatar === 'string' && validAvatar(avatar))) return res.status(400).json({ error: 'bad_image' });
  const { rows } = await pool.query(
    `UPDATE users SET
       language = COALESCE($2, language), theme_mode = COALESCE($3, theme_mode),
       theme_accent = COALESCE($4, theme_accent), base_currency = COALESCE($5, base_currency),
       avatar = COALESCE($6, avatar)
     WHERE id=$1 RETURNING *`,
    [req.user.id,
     ['en', 'ms'].includes(language) ? language : null,
     ['light', 'dark'].includes(theme_mode) ? theme_mode : null,
     ['blue', 'green', 'purple', 'orange', 'red'].includes(theme_accent) ? theme_accent : null,
     /^[A-Za-z]{3}$/.test(base_currency || '') ? base_currency.toUpperCase() : null,
     avatar ?? null]);
  res.json(publicUser(rows[0]));
});

router.put('/password', requireAuth, async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
  if (!(await bcrypt.compare(String(req.body.current || ''), rows[0].password_hash)))
    return res.status(400).json({ error: 'wrong_password' });
  if (String(req.body.next || '').length < 6) return res.status(400).json({ error: 'weak_password' });
  await pool.query('UPDATE users SET password_hash=$2 WHERE id=$1', [req.user.id, await bcrypt.hash(req.body.next, 10)]);
  res.json({ ok: true });
});

module.exports = { router, requireAuth, requireAdmin };
