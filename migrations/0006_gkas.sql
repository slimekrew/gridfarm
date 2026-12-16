-- EarnValley 0006 — GKAS B2B Gateway integration.
--
-- Farm slots are paid through GKAS Pay-In (GCash/QRPh). Each checkout is a
-- local payment order with its own expiry; the raw webhook payloads land in
-- `payment_events` for audit and debugging. Payouts initiated through GKAS
-- store their provider order number on the withdrawal row.

PRAGMA foreign_keys = ON;

CREATE TABLE payment_orders (
	id                TEXT PRIMARY KEY,
	user_id           TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	purpose           TEXT NOT NULL DEFAULT 'farm',
	tier              TEXT,
	amount            INTEGER NOT NULL,
	status            TEXT NOT NULL DEFAULT 'PENDING',
	provider_order_no TEXT,
	trade_no          TEXT,
	channel           TEXT NOT NULL DEFAULT 'GCASH',
	payment_url       TEXT,
	merchant_fee_cents INTEGER,
	net_cents         INTEGER,
	create_response   TEXT,
	last_response     TEXT,
	error             TEXT,
	created_at        INTEGER NOT NULL,
	expires_at        INTEGER NOT NULL,
	paid_at           INTEGER,
	fulfilled_at      INTEGER,
	updated_at        INTEGER NOT NULL
);

CREATE UNIQUE INDEX idx_payment_orders_provider
	ON payment_orders(provider_order_no)
	WHERE provider_order_no IS NOT NULL;
CREATE INDEX idx_payment_orders_user ON payment_orders(user_id, created_at DESC);
CREATE INDEX idx_payment_orders_status ON payment_orders(status, expires_at);

CREATE TABLE payment_events (
	id                TEXT PRIMARY KEY,
	provider_order_no TEXT,
	event             TEXT,
	signature         TEXT,
	verified          INTEGER NOT NULL DEFAULT 0,
	headers           TEXT,
	payload           TEXT NOT NULL,
	received_at       INTEGER NOT NULL
);

CREATE INDEX idx_payment_events_order ON payment_events(provider_order_no, received_at DESC);

ALTER TABLE farms ADD COLUMN payment_order_id TEXT;
CREATE UNIQUE INDEX idx_farms_payment_order
	ON farms(payment_order_id)
	WHERE payment_order_id IS NOT NULL;

ALTER TABLE users ADD COLUMN payout_name TEXT;

ALTER TABLE withdrawals ADD COLUMN provider_order_no TEXT;
ALTER TABLE withdrawals ADD COLUMN payout_error TEXT;
