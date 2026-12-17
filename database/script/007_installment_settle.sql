-- How many instalment payments one transaction covers (more than 1 when settled early).
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS covers INT NOT NULL DEFAULT 1 CHECK (covers >= 1);
