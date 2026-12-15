-- EarnValley 0002 — earned balance split, per-farm 24h payout clock, referrals.
--
-- Two money buckets now live on `accounts`:
--   available = top-up credit. Spends on farms. Never withdrawable.
--   earned    = farm income and referral commission. Withdrawable.
--
-- `pending` is retired: a farm no longer parks income for a nightly sweep. Each
-- farm carries its own `next_payout_at`, set to purchase + 24h, and pays itself
-- when that window opens.

PRAGMA foreign_keys = ON;

ALTER TABLE accounts ADD COLUMN earned INTEGER NOT NULL DEFAULT 0;

ALTER TABLE users ADD COLUMN referral_code TEXT;
ALTER TABLE users ADD COLUMN referred_by TEXT;
ALTER TABLE users ADD COLUMN referral_earned INTEGER NOT NULL DEFAULT 0;

ALTER TABLE farms ADD COLUMN next_payout_at INTEGER;
ALTER TABLE farms ADD COLUMN last_payout_at INTEGER;

-- Everything that was sitting in `pending` was farm income. Move it across.
UPDATE accounts SET earned = earned + pending, pending = 0;

-- Existing accounts need a code so an old user can still invite someone.
UPDATE users
SET referral_code = 'EV' || upper(substr(replace(id, 'usr_', ''), 1, 6))
WHERE referral_code IS NULL;

CREATE UNIQUE INDEX idx_users_referral_code ON users(referral_code);

-- Legacy farms keep their clock: the next window is the day after the last credit.
UPDATE farms
SET next_payout_at = (CAST(strftime('%s', started_day) AS INTEGER) * 1000) + (days_credited + 1) * 86400000
WHERE next_payout_at IS NULL;

CREATE TABLE commissions (
	id         TEXT PRIMARY KEY,
	inviter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	buyer_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	tier       TEXT NOT NULL,
	base       INTEGER NOT NULL,
	rate       INTEGER NOT NULL,
	amount     INTEGER NOT NULL,
	created_at INTEGER NOT NULL
);

CREATE INDEX idx_commissions_inviter ON commissions(inviter_id, created_at DESC);
CREATE INDEX idx_commissions_buyer ON commissions(buyer_id);

CREATE INDEX idx_farms_due ON farms(status, next_payout_at);
