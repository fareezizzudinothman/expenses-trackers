-- Fixed monthly income / expenses and instalments.
CREATE TABLE IF NOT EXISTS recurring (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INT NOT NULL REFERENCES categories(id),
  name VARCHAR(80) NOT NULL,
  type VARCHAR(10) NOT NULL CHECK (type IN ('expense','income')),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  currency CHAR(3) NOT NULL,
  payment_method VARCHAR(20) NOT NULL DEFAULT 'transfer',
  due_day INT NOT NULL DEFAULT 1 CHECK (due_day BETWEEN 1 AND 31),
  total_payments INT CHECK (total_payments BETWEEN 1 AND 600),   -- NULL = no end
  paid_before INT NOT NULL DEFAULT 0 CHECK (paid_before >= 0),   -- paid before it was added here
  last_month CHAR(7) NOT NULL,                                   -- newest month already handled, 'YYYY-MM'
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_recurring_user ON recurring(user_id);

ALTER TABLE transactions ADD COLUMN IF NOT EXISTS paid BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS recurring_id INT REFERENCES recurring(id) ON DELETE SET NULL;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS recurring_month CHAR(7);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tx_recurring_month ON transactions(recurring_id, recurring_month);
