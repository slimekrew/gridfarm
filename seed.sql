-- Local/staging seed. Password for the admin account is `gridfarm123`.
-- Change it before anything public: delete this row and register normally.
--
--   npm run db:seed:local
--   wrangler d1 execute DB --remote --file=./seed.sql

INSERT OR REPLACE INTO users
	(id, email, phone, password_hash, salt, device_id, is_admin, created_at, active_days, last_active_day, gcash_number, gcash_locked)
VALUES
	(
		'usr_seedadmin000000001',
		'admin@gridfarm.local',
		'09000000000',
		'25000:ec73aa4640d22914d4a4819ff0cb140065801b5df99e55ff5908b6f2a3f9b2c0',
		'768ccffa2c2c05b8b1b7b1761c142588',
		'seed',
		1,
		1797272143536,
		0,
		NULL,
		NULL,
		0
	);

INSERT OR REPLACE INTO accounts
	(user_id, available, pending, held, upgrade_credit, lifetime_deposited, lifetime_earned, lifetime_withdrawn)
VALUES
	('usr_seedadmin000000001', 5000, 0, 0, 0, 5000, 0, 0);

INSERT OR REPLACE INTO bonuses (id, user_id, stage, amount, status, kind, unlocked_at)
VALUES
	('bon_seedadmin_1', 'usr_seedadmin000000001', 1, 25, 'UNLOCKED', 'CASH', 1797272143536),
	('bon_seedadmin_2', 'usr_seedadmin000000001', 2, 25, 'LOCKED', 'CASH', NULL),
	('bon_seedadmin_3', 'usr_seedadmin000000001', 3, 25, 'LOCKED', 'CASH', NULL),
	('bon_seedadmin_4', 'usr_seedadmin000000001', 4, 25, 'LOCKED', 'CASH', NULL);
