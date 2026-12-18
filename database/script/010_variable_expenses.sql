-- Variable expenses: monthly bills whose amount changes (electricity, water...). Each month's entry starts
-- with no amount (0) and the amount must be filled in before it can be marked paid.
ALTER TABLE recurring ADD COLUMN IF NOT EXISTS variable BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE recurring DROP CONSTRAINT IF EXISTS recurring_amount_check;
ALTER TABLE recurring ADD CONSTRAINT recurring_amount_check CHECK (amount > 0 OR (variable AND amount = 0));
ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_amount_check;
ALTER TABLE transactions ADD CONSTRAINT transactions_amount_check CHECK (amount > 0 OR (NOT paid AND amount = 0));
