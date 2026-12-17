const express = require('express');
const pool = require('./db');

const app = express();
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'up' });
  } catch (e) {
    res.status(503).json({ status: 'error', db: 'down' });
  }
});

app.listen(3000, () => console.log('API listening on 3000'));
