-- EarnValley 0005 — customizable dashboard popup, single row site settings.
--
-- The crop illustration shown in the popup is bundled artwork with a fixed
-- component path, so there is deliberately no illustration column here.

CREATE TABLE IF NOT EXISTS site_popup (
	id         INTEGER PRIMARY KEY CHECK (id = 1),
	enabled    INTEGER NOT NULL DEFAULT 1,
	title      TEXT NOT NULL,
	body       TEXT NOT NULL,
	cta_label  TEXT NOT NULL,
	cta_href   TEXT NOT NULL,
	updated_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO site_popup (id, enabled, title, body, cta_label, cta_href, updated_at)
VALUES (
	1,
	1,
	'Welcome to EarnValley',
	'Plant a farm, watch it grow, and cash out your earnings every other day. Start with a Sprout farm for just ₱200 and earn ₱50 a day.',
	'Start farming',
	'/farm',
	1797400000000
);
