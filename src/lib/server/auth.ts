import type { DB } from './db';
import { all, first, newId, run } from './db';
import { hashPassword, normalisePhone, randomToken, verifyPassword } from './crypto';
import { dayKey } from '$lib/format';

export const SESSION_COOKIE = 'gf_session';
const SESSION_TTL_MS = 30 * 86_400_000;
const MAX_SESSIONS_PER_USER = 10;

export interface SessionUser {
	id: string;
	email: string;
	phone: string;
	isAdmin: boolean;
	createdAt: number;
	activeDays: number;
	gcash: string | null;
	gcashLocked: boolean;
}

export interface AccountSnapshot {
	userId: string;
	available: number;
	pending: number;
	held: number;
	upgradeCredit: number;
	lifetimeDeposited: number;
	lifetimeEarned: number;
	lifetimeWithdrawn: number;
}

interface UserRow {
	id: string;
	email: string;
	phone: string;
	password_hash: string;
	salt: string;
	is_admin: number;
	created_at: number;
	active_days: number;
	last_active_day: string | null;
	gcash_number: string | null;
	gcash_locked: number;
}

interface AccountRow {
	user_id: string;
	available: number;
	pending: number;
	held: number;
	upgrade_credit: number;
	lifetime_deposited: number;
	lifetime_earned: number;
	lifetime_withdrawn: number;
}

export type AuthResult =
	| { ok: true; userId: string; sessionId: string }
	| { ok: false; error: string };

function toSessionUser(row: UserRow): SessionUser {
	return {
		id: row.id,
		email: row.email,
		phone: row.phone,
		isAdmin: row.is_admin === 1,
		createdAt: row.created_at,
		activeDays: row.active_days,
		gcash: row.gcash_number,
		gcashLocked: row.gcash_locked === 1
	};
}

export async function register(
	db: DB,
	input: { email: string; phone: string; password: string; deviceId: string | null }
): Promise<AuthResult> {
	const email = input.email.trim().toLowerCase();
	const phone = normalisePhone(input.phone);

	if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'That email is not valid.' };
	if (!phone) return { ok: false, error: 'Use a PH mobile number, e.g. 09171234567.' };
	if (input.password.length < 8) return { ok: false, error: 'Password needs at least 8 characters.' };

	const existing = await first<{ id: string }>(
		db,
		'SELECT id FROM users WHERE email = ? OR phone = ? LIMIT 1',
		email,
		phone
	);
	if (existing) return { ok: false, error: 'That email or number is already registered.' };

	const { hash, salt } = await hashPassword(input.password);
	const userId = newId('usr');
	const now = Date.now();
	const today = dayKey();

	// Stage 1 lands immediately: the number was supplied and normalised at signup.
	const bonusRows = [1, 2, 3, 4].map((stage) =>
		db
			.prepare(
				`INSERT INTO bonuses (id, user_id, stage, amount, status, kind, unlocked_at)
				 VALUES (?, ?, ?, 25, ?, 'CASH', ?)`
			)
			.bind(
				newId('bon'),
				userId,
				stage,
				stage === 1 ? 'UNLOCKED' : 'LOCKED',
				stage === 1 ? now : null
			)
	);

	const statements = [
		db
			.prepare(
				`INSERT INTO users (id, email, phone, password_hash, salt, device_id, is_admin, created_at, active_days, last_active_day)
				 VALUES (?, ?, ?, ?, ?, ?, 0, ?, 1, ?)`
			)
			.bind(userId, email, phone, hash, salt, input.deviceId, now, today),
		db
			.prepare(`INSERT INTO accounts (user_id, available, pending, held, upgrade_credit) VALUES (?, 25, 0, 0, 0)`)
			.bind(userId),
		db
			.prepare(
				`INSERT INTO ledger (id, user_id, kind, amount, ref, note, created_at)
				 VALUES (?, ?, 'BONUS', 25, ?, 'Stage 1 — phone verified', ?)`
			)
			.bind(newId('led'), userId, 'bonus:1', now),
		...bonusRows
	];

	try {
		await db.batch(statements);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		if (message.includes('UNIQUE')) return { ok: false, error: 'That email or number is already registered.' };
		return { ok: false, error: 'Could not create the account. Try again.' };
	}

	const sessionId = await createSession(db, userId);
	return { ok: true, userId, sessionId };
}

export async function login(db: DB, email: string, password: string): Promise<AuthResult> {
	const row = await first<UserRow>(
		db,
		'SELECT * FROM users WHERE email = ? LIMIT 1',
		email.trim().toLowerCase()
	);
	if (!row) return { ok: false, error: 'Email or password is wrong.' };

	const valid = await verifyPassword(password, row.password_hash, row.salt);
	if (!valid) return { ok: false, error: 'Email or password is wrong.' };

	const sessionId = await createSession(db, row.id);
	return { ok: true, userId: row.id, sessionId };
}

export async function createSession(db: DB, userId: string): Promise<string> {
	const sessionId = randomToken(32);
	const now = Date.now();

	// Trim old sessions so a shared device cannot accumulate them forever.
	await run(
		db,
		`DELETE FROM sessions WHERE user_id = ? AND id NOT IN (
			SELECT id FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?
		)`,
		userId,
		userId,
		MAX_SESSIONS_PER_USER - 1
	);
	await run(
		db,
		'INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
		sessionId,
		userId,
		now,
		now + SESSION_TTL_MS
	);
	return sessionId;
}

export async function resolveSession(db: DB, sessionId: string | undefined): Promise<SessionUser | null> {
	if (!sessionId) return null;
	const row = await first<UserRow>(
		db,
		`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
		 WHERE s.id = ? AND s.expires_at > ?`,
		sessionId,
		Date.now()
	);
	return row ? toSessionUser(row) : null;
}

export async function destroySession(db: DB, sessionId: string | undefined): Promise<void> {
	if (!sessionId) return;
	await run(db, 'DELETE FROM sessions WHERE id = ?', sessionId);
}

/** Counts distinct active days; called once per request and cheap when already bumped. */
export async function touchActiveDay(db: DB, user: SessionUser): Promise<void> {
	const today = dayKey();
	const bumped = await run(
		db,
		`UPDATE users SET active_days = active_days + 1, last_active_day = ?
		 WHERE id = ? AND (last_active_day IS NULL OR last_active_day != ?)`,
		today,
		user.id,
		today
	);
	if ((bumped.meta?.changes ?? 0) === 1) user.activeDays += 1;
}

export async function getAccount(db: DB, userId: string): Promise<AccountSnapshot> {
	const row = await first<AccountRow>(db, 'SELECT * FROM accounts WHERE user_id = ?', userId);
	if (!row) {
		return {
			userId,
			available: 0,
			pending: 0,
			held: 0,
			upgradeCredit: 0,
			lifetimeDeposited: 0,
			lifetimeEarned: 0,
			lifetimeWithdrawn: 0
		};
	}
	return {
		userId: row.user_id,
		available: row.available,
		pending: row.pending,
		held: row.held,
		upgradeCredit: row.upgrade_credit,
		lifetimeDeposited: row.lifetime_deposited,
		lifetimeEarned: row.lifetime_earned,
		lifetimeWithdrawn: row.lifetime_withdrawn
	};
}

export async function listBonusStages(
	db: DB,
	userId: string
): Promise<Array<{ stage: number; amount: number; status: string; kind: string; unlockedAt: number | null }>> {
	const rows = await all<{ stage: number; amount: number; status: string; kind: string; unlocked_at: number | null }>(
		db,
		'SELECT stage, amount, status, kind, unlocked_at FROM bonuses WHERE user_id = ? ORDER BY stage',
		userId
	);
	return rows.map((r) => ({
		stage: r.stage,
		amount: r.amount,
		status: r.status,
		kind: r.kind,
		unlockedAt: r.unlocked_at
	}));
}
