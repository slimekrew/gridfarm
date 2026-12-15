-- Withdrawals can be drawn from either bucket now. `source` records which one
-- so a cancel, reject or send puts the money back where it came from.
ALTER TABLE withdrawals ADD COLUMN source TEXT NOT NULL DEFAULT 'earned';

CREATE INDEX idx_withdrawals_source ON withdrawals(user_id, source);
