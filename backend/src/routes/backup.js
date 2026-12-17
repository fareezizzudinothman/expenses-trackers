// Database dump for server migration. Admin only. Files live in database/migration/.
const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { requireAdmin } = require('../auth');

const DIR = process.env.MIGRATION_DIR || '/app/migration';
const NAME = /^backup_\d{8}_\d{6}\.sql$/;
router.use(requireAdmin);

router.get('/', (_req, res) => {
  const files = fs.readdirSync(DIR).filter((f) => NAME.test(f)).sort().reverse()
    .map((f) => { const s = fs.statSync(path.join(DIR, f)); return { name: f, size: s.size, created: s.mtime }; });
  res.json(files);
});

router.post('/', (_req, res) => {
  const d = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const name = `backup_${d.slice(0, 8)}_${d.slice(8)}.sql`;
  const out = fs.createWriteStream(path.join(DIR, name));
  const p = spawn('pg_dump', ['--clean', '--if-exists', '--no-owner', '-h', process.env.POSTGRES_HOST || 'postgres',
    '-p', process.env.POSTGRES_PORT || '5432', '-U', process.env.POSTGRES_USER, process.env.POSTGRES_DB],
  { env: { ...process.env, PGPASSWORD: process.env.POSTGRES_PASSWORD } });
  p.stdout.pipe(out);
  let err = '';
  p.stderr.on('data', (c) => (err += c));
  p.on('close', (code) => {
    if (code !== 0) { console.error('pg_dump failed:', err); fs.rmSync(path.join(DIR, name), { force: true }); return res.status(500).json({ error: 'server_error' }); }
    res.json({ name });
  });
});

router.get('/:name', (req, res) => {
  if (!NAME.test(req.params.name)) return res.status(400).json({ error: 'server_error' });
  const f = path.join(DIR, req.params.name);
  fs.existsSync(f) ? res.download(f) : res.status(404).json({ error: 'server_error' });
});

router.delete('/:name', (req, res) => {
  if (!NAME.test(req.params.name)) return res.status(400).json({ error: 'server_error' });
  fs.rmSync(path.join(DIR, req.params.name), { force: true });
  res.json({ ok: true });
});

module.exports = router;
