const router = require('express').Router();
const pool = require('../db');
const { requireAdmin } = require('../auth');
const { getReader, claudeAvailable } = require('../receipts');

router.get('/', async (_req, res) => {
  res.json({ receipt_reader: await getReader(), claude_available: claudeAvailable() });
});

router.put('/', requireAdmin, async (req, res) => {
  if (!['free', 'claude'].includes(req.body.receipt_reader)) return res.status(400).json({ error: 'server_error' });
  await pool.query("UPDATE app_settings SET value=$1 WHERE key='receipt_reader'", [req.body.receipt_reader]);
  res.json({ receipt_reader: req.body.receipt_reader, claude_available: claudeAvailable() });
});

module.exports = router;
