-- EarnValley 0011 — external affiliate accounts, sales, payouts.
--
-- Affiliates are separate from normal users: the admin desk creates their
-- username/password, they log in on affi.earnvalley.xyz, and they earn a
-- percentage of every farm bought by someone who signed up with their link.

PRAGMA foreign_keys = ON;

CREATE TABLE affiliates (
	id            TEXT PRIMARY KEY,
	username      TEXT NOT NULL UNIQUE,
	password_hash TEXT NOT NULL,
	salt          TEXT NOT NULL,
	referral_code TEXT NOT NULL UNIQUE,
	created_at    INTEGER NOT NULL,
	created_by    TEXT
);

CREATE TABLE affiliate_accounts (
	affiliate_id        TEXT PRIMARY KEY REFERENCES affiliates(id) ON DELETE CASCADE,
	earned              INTEGER NOT NULL DEFAULT 0,
	held                INTEGER NOT NULL DEFAULT 0,
	lifetime_earned     INTEGER NOT NULL DEFAULT 0,
	lifetime_withdrawn  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE affiliate_sessions (
	id           TEXT PRIMARY KEY,
	affiliate_id TEXT NOT NULL REFERENCES affiliates(id) ON DELETE CASCADE,
	created_at   INTEGER NOT NULL,
	expires_at   INTEGER NOT NULL
);
CREATE INDEX idx_affiliate_sessions_affiliate ON affiliate_sessions(affiliate_id);

CREATE TABLE affiliate_sales (
	id              TEXT PRIMARY KEY,
	affiliate_id    TEXT NOT NULL REFERENCES affiliates(id) ON DELETE CASCADE,
	buyer_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	farm_id         TEXT,
	payment_order_id TEXT,
	tier            TEXT NOT NULL,
	price           INTEGER NOT NULL,
	rate            INTEGER NOT NULL,
	amount          INTEGER NOT NULL,
	created_at      INTEGER NOT NULL
);
CREATE UNIQUE INDEX idx_affiliate_sales_payment_order
	ON affiliate_sales(payment_order_id)
	WHERE payment_order_id IS NOT NULL;
CREATE INDEX idx_affiliate_sales_affiliate ON affiliate_sales(affiliate_id, created_at DESC);
CREATE INDEX idx_affiliate_sales_buyer ON affiliate_sales(buyer_id);

CREATE TABLE affiliate_payout_accounts (
	affiliate_id   TEXT NOT NULL REFERENCES affiliates(id) ON DELETE CASCADE,
	bank_code      TEXT NOT NULL CHECK (bank_code IN ('GCASH', 'MAYA', 'GTB')),
	account_number TEXT NOT NULL,
	account_name   TEXT NOT NULL,
	created_at     INTEGER NOT NULL,
	updated_at     INTEGER NOT NULL,
	PRIMARY KEY (affiliate_id, bank_code)
);

CREATE TABLE affiliate_withdrawals (
	id           TEXT PRIMARY KEY,
	affiliate_id TEXT NOT NULL REFERENCES affiliates(id) ON DELETE CASCADE,
	amount       INTEGER NOT NULL,
	fee          INTEGER NOT NULL,
	net          INTEGER NOT NULL,
	status       TEXT NOT NULL DEFAULT 'REQUESTED',
	destination  TEXT NOT NULL,
	bank_code    TEXT NOT NULL DEFAULT 'GCASH',
	payout_name  TEXT,
	note         TEXT,
	created_at   INTEGER NOT NULL,
	updated_at   INTEGER NOT NULL
);
CREATE INDEX idx_affiliate_withdrawals_affiliate ON affiliate_withdrawals(affiliate_id, created_at DESC);
CREATE INDEX idx_affiliate_withdrawals_status ON affiliate_withdrawals(status, created_at);

-- Which affiliate brought a normal user in. Kept separate from `referred_by`
-- so a user-referral commission is never paid for an affiliate-sourced signup.
ALTER TABLE users ADD COLUMN referred_by_affiliate TEXT;
