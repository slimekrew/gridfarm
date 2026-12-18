import type { DB } from './db';
import { first, newId, run } from './db';
import { hashPassword, normalisePhone, randomToken, verifyPassword } from './crypto';
import { dayKey } from '#lib/format';
import { SIGNUP_BONUS, REFERRAL } from '#lib/config';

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
	lastActiveDay: string | null;
	gcash: string | null;
	gcashLocked: boolean;
	payoutName: string | null;
	referralCode: string | null;
}

export interface AccountSnapshot {
	userId: string;
	/** Legacy credit balance; new credits are booked to `earned`. */
	credit: number;
	/** Farm income plus referral commission. Withdrawable. */
	earned: number;
	/** Money held against an open payout request. */
	held: number;
	lifetimeDeposited: number;
	lifetimeEarned: number;
	lifetimeWithdrawn: number;
	referralEarned: number;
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
	payout_name: string | null;
	referral_code: string | null;
}

interface AccountRow {
	user_id: string;
	available: number;
	earned: number;
	held: number;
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
		lastActiveDay: row.last_active_day,
		gcash: row.gcash_number,
		gcashLocked: row.gcash_locked === 1,
		payoutName: row.payout_name ?? null,
		referralCode: row.referral_code
	};
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Short, unambiguous invite code. Collisions are retried against the unique index. */
function makeCode(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(5));
	let out = REFERRAL.codePrefix;
	for (const b of bytes) out += CODE_ALPHABET[b % CODE_ALPHABET.length];
	return out;
}

export async function register(
	db: DB,
	input: { email: string; phone?: string | null; password: string; deviceId: string | null; refCode?: string | null }
): Promise<AuthResult> {
	const email = input.email.trim().toLowerCase();
	const rawPhone = (input.phone ?? '').trim();
	const phone = rawPhone ? normalisePhone(rawPhone) : '';

	if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'That email is not valid.' };
	if (rawPhone && !phone) return { ok: false, error: 'Use a PH mobile number, e.g. 09171234567.' };
	if (input.password.length < 8) return { ok: false, error: 'Password needs at least 8 characters.' };

	const existing = phone
		? await first<{ id: string }>(
				db,
				'SELECT id FROM users WHERE email = ? OR phone = ? LIMIT 1',
				email,
				phone
			)
		: await first<{ id: string }>(db, 'SELECT id FROM users WHERE email = ? LIMIT 1', email);
	const genericError = 'Could not create the account with those details. Try again.';
	if (existing) return { ok: false, error: genericError };

	// An unknown code is ignored rather than blocking signup — the invite link is a
	// convenience, not a gate. Affiliate codes are checked first so an affiliate
	// promoter gets the sale commission, not a regular user-referral payout.
	let inviter: string | null = null;
	let affiliateInviter: string | null = null;
	const rawCode = (input.refCode ?? '').trim().toUpperCase();
	if (rawCode) {
		const affiliate = await first<{ id: string }>(
			db,
			'SELECT id FROM affiliates WHERE referral_code = ?',
			rawCode
		);
		if (affiliate) {
			affiliateInviter = affiliate.id;
		} else {
			const found = await first<{ id: string }>(db, 'SELECT id FROM users WHERE referral_code = ?', rawCode);
			inviter = found?.id ?? null;
		}
	}

	const { hash, salt } = await hashPassword(input.password);
	const userId = newId('usr');
	// Phone is optional at signup; the column stays NOT NULL UNIQUE with a synthetic placeholder.
	const storedPhone = phone || `unset:${userId}`;
	const now = Date.now();
	const today = dayKey();

	for (let attempt = 0; attempt < 6; attempt++) {
		const code = makeCode();
		const statements = [
			db
				.prepare(
					`INSERT INTO users (id, email, phone, password_hash, salt, device_id, is_admin, created_at, active_days, last_active_day, referral_code, referred_by, referred_by_affiliate)
					 VALUES (?, ?, ?, ?, ?, ?, 0, ?, 1, ?, ?, ?, ?)`
				)
				.bind(userId, email, storedPhone, hash, salt, input.deviceId, now, today, code, inviter, affiliateInviter),
			// The welcome bonus is cash, not credit: it lands in `earned` and is
			// withdrawable the moment the account can request a payout.
			db
				.prepare(
					`INSERT INTO accounts (user_id, available, pending, held, upgrade_credit, earned)
					 VALUES (?, 0, 0, 0, 0, ?)`
				)
				.bind(userId, SIGNUP_BONUS),
			db
				.prepare(
					`INSERT INTO ledger (id, user_id, kind, amount, ref, note, created_at)
					 VALUES (?, ?, 'BONUS', ?, 'signup', 'Welcome bonus', ?)`
				)
				.bind(newId('led'), userId, SIGNUP_BONUS, now)
		];

		try {
			await db.batch(statements);
			const sessionId = await createSession(db, userId);
			return { ok: true, userId, sessionId };
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			if (message.includes('users.email') || message.includes('users.phone')) {
				return { ok: false, error: genericError };
			}
			// A referral code collision is the only expected retryable failure.
			if (!message.includes('referral_code')) {
				return { ok: false, error: genericError };
			}
		}
	}

	return { ok: false, error: genericError };
}

export async function login(db: DB, email: string, password: string): Promise<AuthResult> {
	const row = await first<UserRow>(db, 'SELECT * FROM users WHERE email = ? LIMIT 1', email.trim().toLowerCase());
	if (!row) return { ok: false, error: 'Email or password is wrong.' };

	const valid = await verifyPassword(password, row.password_hash, row.salt);
	if (!valid) return { ok: false, error: 'Email or password is wrong.' };

	const sessionId = await createSession(db, row.id);
	return { ok: true, userId: row.id, sessionId };
}

/**
 * Verifies credentials and returns the user id without creating a session.
 * Used by the admin desk so a non-admin login never mints a session row.
 */
export async function authenticate(
	db: DB,
	email: string,
	password: string
): Promise<{ ok: true; userId: string; isAdmin: boolean } | { ok: false; error: string }> {
	const row = await first<UserRow>(db, 'SELECT * FROM users WHERE email = ? LIMIT 1', email.trim().toLowerCase());
	if (!row) return { ok: false, error: 'Email or password is wrong.' };

	const valid = await verifyPassword(password, row.password_hash, row.salt);
	if (!valid) return { ok: false, error: 'Email or password is wrong.' };

	return { ok: true, userId: row.id, isAdmin: row.is_admin === 1 };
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
	const row = await first<AccountRow>(
		db,
		`SELECT a.*, u.referral_earned FROM accounts a
		 JOIN users u ON u.id = a.user_id WHERE a.user_id = ?`,
		userId
	);
	if (!row) {
		return {
			userId,
			credit: 0,
			earned: 0,
			held: 0,
			lifetimeDeposited: 0,
			lifetimeEarned: 0,
			lifetimeWithdrawn: 0,
			referralEarned: 0
		};
	}
	const extra = row as AccountRow & { referral_earned?: number };
	return {
		userId: row.user_id,
		credit: row.available,
		earned: row.earned,
		held: row.held,
		lifetimeDeposited: row.lifetime_deposited,
		lifetimeEarned: row.lifetime_earned,
		lifetimeWithdrawn: row.lifetime_withdrawn,
		referralEarned: extra.referral_earned ?? 0
	};
}

export async function referralCodeFor(db: DB, userId: string): Promise<string | null> {
	const row = await first<{ referral_code: string | null }>(
		db,
		'SELECT referral_code FROM users WHERE id = ?',
		userId
	);
	return row?.referral_code ?? null;
}
