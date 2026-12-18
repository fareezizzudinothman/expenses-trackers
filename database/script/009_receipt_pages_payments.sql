-- A long receipt can be several photos: one transaction, many photos, kept in order.
ALTER TABLE receipts DROP CONSTRAINT IF EXISTS receipts_transaction_id_key;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS position SMALLINT NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS receipts_tx_idx ON receipts(transaction_id);

-- "Card" is split into debit and credit card; existing card payments become debit card.
UPDATE transactions SET payment_method='debit_card' WHERE payment_method='card';
UPDATE recurring SET payment_method='debit_card' WHERE payment_method='card';
-- The sample fixed items named after ShopeePay / TikTok Pay use those methods.
UPDATE recurring SET payment_method='shopeepay' WHERE name ILIKE 'shopeepay%(dummy)';
UPDATE recurring SET payment_method='tiktokpay' WHERE name ILIKE 'tiktok pay%(dummy)';
UPDATE transactions t SET payment_method=r.payment_method FROM recurring r
  WHERE t.recurring_id=r.id AND r.name LIKE '%(dummy)' AND r.payment_method IN ('shopeepay','tiktokpay');
