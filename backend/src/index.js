require('express-async-errors');
const express = require('express');
const pool = require('./db');
const migrate = require('./migrate');
const { generateAll } = require('./recurring');
const { router: authRouter, requireAuth } = require('./auth');

const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(express.text({ type: 'text/csv', limit: '10mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'up' });
  } catch {
    res.status(503).json({ status: 'error', db: 'down' });
  }
});

app.use('/api/auth', authRouter);
for (const r of ['categories', 'transactions', 'dashboard', 'budgets', 'recurring', 'receipts', 'settings', 'backup', 'data']) {
  try { app.use(`/api/${r}`, requireAuth, require(`./routes/${r}`)); } catch (e) {
    if (e.code !== 'MODULE_NOT_FOUND') throw e;
  }
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

(async () => {
  for (let i = 0; i < 20; i++) {
    try { await migrate(); break; } catch (e) { console.error('migrate retry', e.message); await new Promise((r) => setTimeout(r, 2000)); }
  }
  const tick = async () => {
    await generateAll().catch((e) => console.error('fixed items', e.message));
    // photos scanned but never saved with a transaction
    await pool.query("DELETE FROM receipts WHERE transaction_id IS NULL AND created_at < NOW() - interval '1 day'").catch((e) => console.error('receipts cleanup', e.message));
  };
  await tick();
  setInterval(tick, 10 * 60 * 1000); // picks up the 1st of the month, and any month missed while the server was off
  app.listen(2001, () => console.log('API listening on 2001'));
})();
