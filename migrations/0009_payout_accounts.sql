-- EarnValley 0009 — one payout account per bank (GCash, Maya, GoTyme).
--
-- GKAS Pay-Out now accepts bankCode GCASH, MAYA, or GTB. Each user may connect
-- at most one account per destination; the composite primary key enforces it.
-- Existing GCash columns on users are migrated into payout_accounts. Withdrawals
-- snapshot the destination bank, number, and account name so history and admin
-- review keep the exact details a payout was sent to.

PRAGMA foreign_keys = ON;

CREATE TABLE payout_accounts (
	user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	bank_code      TEXT NOT NULL CHECK (bank_code IN ('GCASH', 'MAYA', 'GTB')),
	account_number TEXT NOT NULL,
	account_name   TEXT NOT NULL,
	created_at     INTEGER NOT NULL,
	updated_at     INTEGER NOT NULL,
	PRIMARY KEY (user_id, bank_code)
);

INSERT OR IGNORE INTO payout_accounts (user_id, bank_code, account_number, account_name, created_at, updated_at)
	SELECT id, 'GCASH', gcash_number, payout_name, created_at, created_at
	FROM users
	WHERE gcash_number IS NOT NULL AND gcash_number <> ''
	  AND payout_name IS NOT NULL AND payout_name <> '';

ALTER TABLE withdrawals ADD COLUMN bank_code TEXT NOT NULL DEFAULT 'GCASH';
ALTER TABLE withdrawals ADD COLUMN payout_name TEXT;

UPDATE withdrawals
	SET payout_name = (SELECT payout_name FROM users WHERE users.id = withdrawals.user_id)
	WHERE payout_name IS NULL;
