-- GridFarm — initial schema.
-- All money columns are whole pesos, stored as INTEGER. Never floats.

PRAGMA foreign_keys = ON;

CREATE TABLE users (
	id             TEXT PRIMARY KEY,
	email          TEXT NOT NULL UNIQUE,
	phone          TEXT NOT NULL UNIQUE,
	password_hash  TEXT NOT NULL,
	salt           TEXT NOT NULL,
	device_id      TEXT,
	is_admin       INTEGER NOT NULL DEFAULT 0,
	created_at     INTEGER NOT NULL,
	active_days    INTEGER NOT NULL DEFAULT 0,
	last_active_day TEXT,
	gcash_number   TEXT,
	gcash_locked   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE sessions (
	id         TEXT PRIMARY KEY,
	user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);

CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE accounts (
	user_id            TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
	available          INTEGER NOT NULL DEFAULT 0,
	pending            INTEGER NOT NULL DEFAULT 0,
	held               INTEGER NOT NULL DEFAULT 0,
	upgrade_credit     INTEGER NOT NULL DEFAULT 0,
	lifetime_deposited INTEGER NOT NULL DEFAULT 0,
	lifetime_earned    INTEGER NOT NULL DEFAULT 0,
	lifetime_withdrawn INTEGER NOT NULL DEFAULT 0
);

-- One farm per row. A tier can be bought up to its slot cap; every farm has its own clock.
CREATE TABLE farms (
	id             TEXT PRIMARY KEY,
	user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	tier           TEXT NOT NULL,
	price          INTEGER NOT NULL,
	daily          INTEGER NOT NULL,
	days           INTEGER NOT NULL,
	started_day    TEXT NOT NULL,
	expires_day    TEXT NOT NULL,
	days_credited  INTEGER NOT NULL DEFAULT 0,
	status         TEXT NOT NULL DEFAULT 'ACTIVE'
);

CREATE INDEX idx_farms_user ON farms(user_id);
CREATE INDEX idx_farms_status ON farms(status);

-- Append-only audit trail. Balances live in `accounts`; this records why they moved.
CREATE TABLE ledger (
	id         TEXT PRIMARY KEY,
	user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	kind       TEXT NOT NULL,
	amount     INTEGER NOT NULL,
	ref        TEXT,
	note       TEXT,
	created_at INTEGER NOT NULL
);

CREATE INDEX idx_ledger_user ON ledger(user_id, created_at DESC);

CREATE TABLE withdrawals (
	id          TEXT PRIMARY KEY,
	user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	amount      INTEGER NOT NULL,
	fee         INTEGER NOT NULL,
	net         INTEGER NOT NULL,
	status      TEXT NOT NULL DEFAULT 'REQUESTED',
	destination TEXT NOT NULL,
	note        TEXT,
	created_at  INTEGER NOT NULL,
	updated_at  INTEGER NOT NULL
);

CREATE INDEX idx_withdrawals_user ON withdrawals(user_id, created_at DESC);
CREATE INDEX idx_withdrawals_status ON withdrawals(status, created_at);

CREATE TABLE bonuses (
	id          TEXT PRIMARY KEY,
	user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	stage       INTEGER NOT NULL,
	amount      INTEGER NOT NULL,
	status      TEXT NOT NULL DEFAULT 'LOCKED',
	kind        TEXT NOT NULL DEFAULT 'CASH',
	unlocked_at INTEGER,
	UNIQUE(user_id, stage)
);

-- Cron bookkeeping so a replayed tick cannot double-credit.
CREATE TABLE runs (
	id         TEXT PRIMARY KEY,
	day        TEXT NOT NULL,
	kind       TEXT NOT NULL,
	created_at INTEGER NOT NULL,
	UNIQUE(day, kind)
);
