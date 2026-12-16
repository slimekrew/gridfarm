-- Fixed-window rate limit counters, keyed by scope + identity (e.g. `login:ip:1.2.3.4`).
CREATE TABLE rate_limits (
	key      TEXT PRIMARY KEY,
	count    INTEGER NOT NULL,
	reset_at INTEGER NOT NULL
);

CREATE INDEX idx_rate_limits_reset ON rate_limits(reset_at);
