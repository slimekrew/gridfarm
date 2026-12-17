-- EarnValley 0010 — admin broadcast notifications + per-user read receipts.
--
-- Every notification is sent to everyone; a user's unread count is the number
-- of notifications with no matching row in notification_reads. Opening the
-- notification panel marks all current notifications read for that user.

PRAGMA foreign_keys = ON;

CREATE TABLE notifications (
	id         TEXT PRIMARY KEY,
	title      TEXT NOT NULL,
	body       TEXT NOT NULL,
	created_at INTEGER NOT NULL
);

CREATE INDEX idx_notifications_created ON notifications(created_at DESC);

CREATE TABLE notification_reads (
	user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	notification_id TEXT NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
	read_at         INTEGER NOT NULL,
	PRIMARY KEY (user_id, notification_id)
);
