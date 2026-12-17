-- '' = none, 'emoji:🐱' = ready-made avatar, 'data:image/...' = uploaded photo (kept in the DB so backups include it)
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT NOT NULL DEFAULT '';
