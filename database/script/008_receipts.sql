-- Receipt photos (kept in the DB so backups include them) and app-wide settings.
CREATE TABLE IF NOT EXISTS receipts (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  transaction_id INT UNIQUE REFERENCES transactions(id) ON DELETE CASCADE, -- NULL until the transaction is saved
  mime VARCHAR(20) NOT NULL DEFAULT 'image/jpeg',
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_receipts_user ON receipts(user_id);

CREATE TABLE IF NOT EXISTS app_settings (
  key VARCHAR(50) PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT INTO app_settings(key, value) VALUES ('receipt_reader', 'free') ON CONFLICT DO NOTHING;
