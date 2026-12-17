CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(60) NOT NULL,
  type VARCHAR(10) NOT NULL CHECK (type IN ('expense','income')),
  icon VARCHAR(10) NOT NULL DEFAULT '📦',
  color VARCHAR(9) NOT NULL DEFAULT '#6b7280',
  UNIQUE (user_id, name, type)
);
