/**
 * Affiliate accounts, sales commissions and payouts.
 *
 * Affiliates are a separate identity from normal users: admin creates them,
 * they log in on affi.earnvalley.xyz, and their commission balance lives in
 * `affiliate_accounts` so payout holds never touch normal user balances.
 */
import type { DB } from './db';
import { all, first, guardedUpdate, newId, run } from './db';
import { hashPassword, verifyPassword, randomToken } from './crypto';
import { manilaDayBounds, manilaHour, redactEmail, redactPhone } from '#lib/format';
import { WITHDRAW, TIER_BY_ID, feeFor, netOf, type TierId } from '#lib/config';
import { AFFILIATE, AFFILIATE_SESSION_COOKIE, type AffiliateAccountSnapshot, type AffiliateSaleView } from '#lib/affiliates';
import type { BankCode } from '#lib/banks';
import { sendAffiliateWithdrawalViaGkas } from './payouts';

export { AFFILIATE_SESSION_COOKIE };

export type AffiliateResult<T> = { ok: true; data: T } | { ok: false; error: string };

export interface AffiliateRecord {
	id: string;
	username: string;
	referralCode: string;
	createdAt: number;
}

const SESSION_TTL_MS = 30 * 86_400_000;
const MAX_SESSIONS_PER_AFFILIATE = 10;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Affiliates whose cashout requests are paid automatically without admin confirmation. */
const AUTO_PAY_AFFILIATE_USERNAMES = new Set(['gbloodlocote']);

function makeAffiliateCode(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(5));
	let out = AFFILIATE.codePrefix;
	for (const b of bytes) out += CODE_ALPHABET[b % CODE_ALPHABET.length];
	return out;
}

export function normaliseUsername(raw: string): string {
	return raw.trim().toLowerCase();
}

export async function createAffiliate(
	db: DB,
	rawUsername: string,
	password: string,
	createdBy: string | null
): Promise<AffiliateResult<AffiliateRecord>> {
	const username = normaliseUsername(rawUsername);
	if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username)) {
		return { ok: false, error: 'Username must be 3–30 characters: letters, numbers, dots, dashes or underscores.' };
	}
	if (password.length < 8) return { ok: false, error: 'Password needs at least 8 characters.' };

	const existing = await first<{ id: string }>(db, 'SELECT id FROM affiliates WHERE username = ? LIMIT 1', username);
	if (existing) return { ok: false, error: 'That affiliate username already exists.' };

	const { hash, salt } = await hashPassword(password);
	const id = newId('aff');
	const now = Date.now();

	for (let attempt = 0; attempt < 6; attempt++) {
		const code = makeAffiliateCode();
		try {
			await db.batch([
				db
					.prepare(
						`INSERT INTO affiliates (id, username, password_hash, salt, referral_code, created_at, created_by)
						 VALUES (?, ?, ?, ?, ?, ?, ?)`
					)
					.bind(id, username, hash, salt, code, now, createdBy),
				db
					.prepare(
						`INSERT INTO affiliate_accounts (affiliate_id, earned, held, lifetime_earned, lifetime_withdrawn)
						 VALUES (?, 0, 0, 0, 0)`
					)
					.bind(id)
			]);
			return { ok: true, data: { id, username, referralCode: code, createdAt: now } };
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			if (message.includes('affiliates.username')) {
				return { ok: false, error: 'That affiliate username already exists.' };
			}
			if (!message.includes('referral_code')) {
				return { ok: false, error: 'Could not create the affiliate account. Try again.' };
			}
		}
	}
	return { ok: false, error: 'Could not generate a unique affiliate code. Try again.' };
}

export async function authenticateAffiliate(
	db: DB,
	rawUsername: string,
	password: string
): Promise<AffiliateResult<AffiliateRecord>> {
	const row = await first<{
		id: string;
		username: string;
		password_hash: string;
		salt: string;
		referral_code: string;
		created_at: number;
	}>(
		db,
		'SELECT id, username, password_hash, salt, referral_code, created_at FROM affiliates WHERE username = ? LIMIT 1',
		normaliseUsername(rawUsername)
	);
	if (!row) return { ok: false, error: 'Username or password is wrong.' };
	if (!(await verifyPassword(password, row.password_hash, row.salt))) {
		return { ok: false, error: 'Username or password is wrong.' };
	}
	return {
		ok: true,
		data: { id: row.id, username: row.username, referralCode: row.referral_code, createdAt: row.created_at }
	};
}

export async function createAffiliateSession(db: DB, affiliateId: string): Promise<string> {
	const sessionId = randomToken(32);
	const now = Date.now();
	await run(
		db,
		`DELETE FROM affiliate_sessions WHERE affiliate_id = ? AND id NOT IN (
			SELECT id FROM affiliate_sessions WHERE affiliate_id = ? ORDER BY created_at DESC LIMIT ?
		)`,
		affiliateId,
		affiliateId,
		MAX_SESSIONS_PER_AFFILIATE - 1
	);
	await run(
		db,
		'INSERT INTO affiliate_sessions (id, affiliate_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
		sessionId,
		affiliateId,
		now,
		now + SESSION_TTL_MS
	);
	return sessionId;
}

export async function resolveAffiliateSession(
	db: DB,
	sessionId: string | undefined
): Promise<AffiliateRecord | null> {
	if (!sessionId) return null;
	const row = await first<{
		id: string;
		username: string;
		referral_code: string;
		created_at: number;
	}>(
		db,
		`SELECT a.id, a.username, a.referral_code, a.created_at
		 FROM affiliate_sessions s JOIN affiliates a ON a.id = s.affiliate_id
		 WHERE s.id = ? AND s.expires_at > ?`,
		sessionId,
		Date.now()
	);
	return row
		? { id: row.id, username: row.username, referralCode: row.referral_code, createdAt: row.created_at }
		: null;
}

export async function destroyAffiliateSession(db: DB, sessionId: string | undefined): Promise<void> {
	if (!sessionId) return;
	await run(db, 'DELETE FROM affiliate_sessions WHERE id = ?', sessionId);
}

export async function getAffiliateAccount(db: DB, affiliateId: string): Promise<AffiliateAccountSnapshot> {
	const row = await first<{
		earned: number;
		held: number;
		lifetime_earned: number;
		lifetime_withdrawn: number;
	}>(
		db,
		'SELECT earned, held, lifetime_earned, lifetime_withdrawn FROM affiliate_accounts WHERE affiliate_id = ?',
		affiliateId
	);
	return {
		earned: row?.earned ?? 0,
		held: row?.held ?? 0,
		lifetimeEarned: row?.lifetime_earned ?? 0,
		lifetimeWithdrawn: row?.lifetime_withdrawn ?? 0
	};
}

/** Called from grantFarmPaid when a buyer with an affiliate link pays for a farm. */
export async function creditAffiliateSale(
	db: DB,
	buyerId: string,
	tierId: TierId,
	price: number,
	farmId: string,
	paymentOrderId: string,
	now: number
): Promise<number> {
	const buyer = await first<{ referred_by_affiliate: string | null }>(
		db,
		'SELECT referred_by_affiliate FROM users WHERE id = ?',
		buyerId
	);
	const affiliateId = buyer?.referred_by_affiliate;
	if (!affiliateId) return 0;
	const affiliate = await first<{ id: string }>(db, 'SELECT id FROM affiliates WHERE id = ?', affiliateId);
	if (!affiliate) return 0;

	const amount = Math.floor(price * AFFILIATE.rate);
	if (amount <= 0) return 0;

	const inserted = await guardedUpdate(
		db,
		`INSERT INTO affiliate_sales (id, affiliate_id, buyer_id, farm_id, payment_order_id, tier, price, rate, amount, created_at)
		 SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
		 WHERE NOT EXISTS (SELECT 1 FROM affiliate_sales WHERE payment_order_id = ?)`,
		newId('afs'),
		affiliateId,
		buyerId,
		farmId,
		paymentOrderId,
		tierId,
		price,
		Math.round(AFFILIATE.rate * 100),
		amount,
		now,
		paymentOrderId
	);
	if (!inserted) return 0;

	const updated = await guardedUpdate(
		db,
		`UPDATE affiliate_accounts
		 SET earned = earned + ?, lifetime_earned = lifetime_earned + ?
		 WHERE affiliate_id = ?`,
		amount,
		amount,
		affiliateId
	);
	if (!updated) {
		await run(
			db,
			`INSERT OR IGNORE INTO affiliate_accounts (affiliate_id, earned, held, lifetime_earned, lifetime_withdrawn)
			 VALUES (?, ?, 0, ?, 0)`,
			affiliateId,
			amount,
			amount
		);
	}
	return amount;
}

export async function listAffiliateSales(
	db: DB,
	affiliateId: string,
	limit = 100
): Promise<AffiliateSaleView[]> {
	const rows = await all<{
		id: string;
		buyer_email: string;
		tier: string;
		price: number;
		amount: number;
		created_at: number;
	}>(
		db,
		`SELECT s.id, u.email AS buyer_email, s.tier, s.price, s.amount, s.created_at
		 FROM affiliate_sales s JOIN users u ON u.id = s.buyer_id
		 WHERE s.affiliate_id = ?
		 ORDER BY s.created_at DESC, s.id DESC
		 LIMIT ?`,
		affiliateId,
		Math.min(Math.max(limit, 1), 500)
	);
	return rows.map((r) => ({
		id: r.id,
		buyer: redactEmail(r.buyer_email),
		tier: r.tier as TierId,
		tierName: TIER_BY_ID[r.tier as TierId]?.name ?? r.tier,
		price: r.price,
		amount: r.amount,
		createdAt: r.created_at
	}));
}

export async function affiliateSalesSummary(
	db: DB,
	affiliateId: string
): Promise<{ count: number; volume: number; commission: number }> {
	const row = await first<{ count: number; volume: number | null; commission: number | null }>(
		db,
		`SELECT COUNT(*) AS count, COALESCE(SUM(price), 0) AS volume, COALESCE(SUM(amount), 0) AS commission
		 FROM affiliate_sales WHERE affiliate_id = ?`,
		affiliateId
	);
	return { count: row?.count ?? 0, volume: row?.volume ?? 0, commission: row?.commission ?? 0 };
}

export function affiliateCashoutOpen(now: number): boolean {
	const hour = manilaHour(now);
	return hour >= WITHDRAW.windowStartHour && hour < WITHDRAW.windowEndHour;
}

export function affiliateCashoutClosedMessage(now: number): string {
	return manilaHour(now) >= WITHDRAW.windowEndHour
		? 'You can cash out again tomorrow at 11am, ph time.'
		: 'You can withdraw later at 11am.';
}

export interface AffiliateOpenWithdrawal {
	id: string;
	amount: number;
	net: number;
	status: string;
	createdAt: number;
	bankCode?: string;
}

export interface AffiliateWithdrawState {
	open: AffiliateOpenWithdrawal[];
	lastAt: number | null;
	hasBalance: boolean;
	dailyCount: number;
	dailyLimit: number;
	windowOpen: boolean;
	canRequest: boolean;
	reason: string | null;
}

export async function affiliateWithdrawState(
	db: DB,
	affiliateId: string,
	now: number = Date.now()
): Promise<AffiliateWithdrawState> {
	const bounds = manilaDayBounds(now);
	const [openOrders, last, account, dailyCount] = await Promise.all([
		all<{ id: string; amount: number; net: number; status: string; created_at: number; bank_code: string }>(
			db,
			`SELECT id, amount, net, status, created_at, bank_code FROM affiliate_withdrawals
			 WHERE affiliate_id = ? AND status IN ('REQUESTED', 'PROCESSING')
			 ORDER BY created_at DESC LIMIT 6`,
			affiliateId
		),
		first<{ created_at: number }>(
			db,
			'SELECT created_at FROM affiliate_withdrawals WHERE affiliate_id = ? ORDER BY created_at DESC LIMIT 1',
			affiliateId
		),
		first<{ earned: number }>(
			db,
			'SELECT earned FROM affiliate_accounts WHERE affiliate_id = ?',
			affiliateId
		),
		first<{ n: number }>(
			db,
			`SELECT COUNT(*) AS n FROM affiliate_withdrawals
			 WHERE affiliate_id = ? AND created_at >= ? AND created_at < ?
			   AND status NOT IN ('CANCELLED', 'REJECTED')`,
			affiliateId,
			bounds.start,
			bounds.end
		)
	]);

	const hasBalance = (account?.earned ?? 0) >= WITHDRAW.min;
	const count = dailyCount?.n ?? 0;
	const windowOpen = affiliateCashoutOpen(now);
	let reason: string | null = null;
	if (!hasBalance) reason = `You need at least ₱${WITHDRAW.min} earned to cash out.`;
	else if (!windowOpen) reason = affiliateCashoutClosedMessage(now);
	else if (count >= WITHDRAW.dailyLimit) {
		reason = `You have reached the ${WITHDRAW.dailyLimit} withdrawals limit for today. You can cash out again tomorrow at 11am, ph time.`;
	}

	return {
		open: openOrders.map((r) => ({
			id: r.id,
			amount: r.amount,
			net: r.net,
			status: r.status,
			createdAt: r.created_at,
			bankCode: r.bank_code
		})),
		lastAt: last?.created_at ?? null,
		hasBalance,
		dailyCount: count,
		dailyLimit: WITHDRAW.dailyLimit,
		windowOpen,
		canRequest: reason === null,
		reason
	};
}

async function restoreAffiliateHold(db: DB, affiliateId: string, amount: number): Promise<void> {
	await run(
		db,
		'UPDATE affiliate_accounts SET earned = earned + ?, held = held - ? WHERE affiliate_id = ?',
		amount,
		amount,
		affiliateId
	);
}

export async function requestAffiliateWithdrawal(
	db: DB,
	affiliateId: string,
	amount: number,
	destination: string,
	now: number = Date.now(),
	bankCode: BankCode = 'GCASH',
	accountName: string | null = null
): Promise<AffiliateResult<{ id: string; net: number; fee: number }>> {
	if (!Number.isInteger(amount)) return { ok: false, error: 'Whole pesos only.' };
	if (amount < WITHDRAW.min) return { ok: false, error: `Minimum payout is ₱${WITHDRAW.min}.` };
	if (amount > WITHDRAW.max) return { ok: false, error: `Maximum payout is ₱${WITHDRAW.max}.` };

	const state = await affiliateWithdrawState(db, affiliateId, now);
	if (!state.canRequest) return { ok: false, error: state.reason ?? 'Payout not available yet.' };

	const fee = feeFor(amount);
	const net = netOf(amount);
	const id = newId('awd');
	const bounds = manilaDayBounds(now);

	const held = await guardedUpdate(
		db,
		`UPDATE affiliate_accounts SET earned = earned - ?, held = held + ?
		 WHERE affiliate_id = ? AND earned >= ?`,
		amount,
		amount,
		affiliateId,
		amount
	);
	if (!held) return { ok: false, error: 'Not enough earned balance.' };

	try {
		const created = await guardedUpdate(
			db,
			`INSERT INTO affiliate_withdrawals (id, affiliate_id, amount, fee, net, status, destination, bank_code, payout_name, created_at, updated_at)
			 SELECT ?, ?, ?, ?, ?, 'REQUESTED', ?, ?, ?, ?, ?
			 WHERE (SELECT COUNT(*) FROM affiliate_withdrawals
			        WHERE affiliate_id = ? AND created_at >= ? AND created_at < ?
			          AND status NOT IN ('CANCELLED', 'REJECTED')) < ?`,
			id,
			affiliateId,
			amount,
			fee,
			net,
			destination,
			bankCode,
			accountName,
			now,
			now,
			affiliateId,
			bounds.start,
			bounds.end,
			WITHDRAW.dailyLimit
		);
		if (!created) {
			await restoreAffiliateHold(db, affiliateId, amount);
			const after = await affiliateWithdrawState(db, affiliateId, now);
			return { ok: false, error: after.reason ?? 'Payout not available yet.' };
		}
	} catch {
		await run(
			db,
			`UPDATE affiliate_withdrawals SET status = 'CANCELLED', updated_at = ? WHERE id = ? AND status = 'REQUESTED'`,
			Date.now(),
			id
		).catch(() => {});
		await restoreAffiliateHold(db, affiliateId, amount);
		return { ok: false, error: 'Could not create the payout. Try again.' };
	}

	const affiliate = await first<{ username: string }>(
		db,
		'SELECT username FROM affiliates WHERE id = ?',
		affiliateId
	);
	if (affiliate && AUTO_PAY_AFFILIATE_USERNAMES.has(affiliate.username)) {
		// Auto-pay gets the payout submitted immediately; a gateway failure leaves
		// the request REQUESTED with `payout_error` set for the admin desk.
		await sendAffiliateWithdrawalViaGkas(db, id);
	}

	return { ok: true, data: { id, net, fee } };
}

export async function cancelAffiliateWithdrawal(
	db: DB,
	affiliateId: string,
	id: string
): Promise<AffiliateResult<null>> {
	const row = await first<{ amount: number; status: string }>(
		db,
		'SELECT amount, status FROM affiliate_withdrawals WHERE id = ? AND affiliate_id = ?',
		id,
		affiliateId
	);
	if (!row) return { ok: false, error: 'Payout not found.' };
	if (row.status !== 'REQUESTED') return { ok: false, error: 'Too late to cancel — already processing.' };

	const updated = await guardedUpdate(
		db,
		`UPDATE affiliate_withdrawals SET status = 'CANCELLED', updated_at = ?
		 WHERE id = ? AND status = 'REQUESTED' AND sending_at IS NULL AND provider_order_no IS NULL`,
		Date.now(),
		id
	);
	if (!updated) return { ok: false, error: 'That payout already moved.' };

	await restoreAffiliateHold(db, affiliateId, row.amount);
	return { ok: true, data: null };
}

export async function adminAdvanceAffiliateWithdrawal(
	db: DB,
	id: string,
	action: 'approve' | 'pay' | 'send' | 'reject'
): Promise<AffiliateResult<{ status: string }>> {
	const row = await first<{
		id: string;
		affiliate_id: string;
		amount: number;
		net: number;
		status: string;
	}>(
		db,
		'SELECT id, affiliate_id, amount, net, status FROM affiliate_withdrawals WHERE id = ?',
		id
	);
	if (!row) return { ok: false, error: 'Payout not found.' };
	const now = Date.now();

	if (action === 'approve') {
		if (row.status !== 'REQUESTED') return { ok: false, error: 'Only requested payouts can be marked processing.' };
		const ok = await guardedUpdate(
			db,
			`UPDATE affiliate_withdrawals SET status = 'PROCESSING', updated_at = ? WHERE id = ? AND status = 'REQUESTED'`,
			now,
			id
		);
		return ok
			? { ok: true, data: { status: 'PROCESSING' } }
			: { ok: false, error: 'State changed.' };
	}

	if (action === 'pay') {
		if (row.status !== 'PROCESSING') {
			return { ok: false, error: 'Mark the payout processing first.' };
		}
		// Final step: submit to GKAS Pay-Out. A gateway failure leaves the row
		// PROCESSING with `payout_error` set for a retry or manual settle.
		const sent = await sendAffiliateWithdrawalViaGkas(db, id);
		if (!sent.ok) return { ok: false, error: sent.error };
		return { ok: true, data: { status: sent.status } };
	}

	if (action === 'send') {
		if (row.status !== 'PROCESSING' && row.status !== 'REQUESTED') {
			return { ok: false, error: 'Only approved payouts can be sent.' };
		}
		// A payout submitted to GKAS settles through its webhook, never through
		// a manual mark-sent: releasing the hold here would pay twice.
		const ok = await guardedUpdate(
			db,
			`UPDATE affiliate_withdrawals SET status = 'SENT', updated_at = ?
			 WHERE id = ? AND status IN ('PROCESSING', 'REQUESTED')
			   AND provider_order_no IS NULL AND sending_at IS NULL`,
			now,
			id
		);
		if (!ok) {
			return {
				ok: false,
				error: 'State changed, or this payout was already submitted to GKAS.'
			};
		}
		await run(
			db,
			`UPDATE affiliate_accounts
			 SET held = held - ?, lifetime_withdrawn = lifetime_withdrawn + ?
			 WHERE affiliate_id = ?`,
			row.amount,
			row.net,
			row.affiliate_id
		);
		return { ok: true, data: { status: 'SENT' } };
	}

	if (row.status === 'SENT' || row.status === 'REJECTED' || row.status === 'CANCELLED') {
		return { ok: false, error: 'That payout is already final.' };
	}
	const ok = await guardedUpdate(
		db,
		`UPDATE affiliate_withdrawals SET status = 'REJECTED', updated_at = ?
		 WHERE id = ? AND status IN ('REQUESTED', 'PROCESSING')
		   AND provider_order_no IS NULL AND sending_at IS NULL`,
		now,
		id
	);
	if (!ok) {
		return {
			ok: false,
			error: 'State changed, or this payout was already submitted to GKAS.'
		};
	}
	await restoreAffiliateHold(db, row.affiliate_id, row.amount);
	return { ok: true, data: { status: 'REJECTED' } };
}

export interface AffiliatePayoutHistoryRow {
	id: string;
	amount: number;
	net: number;
	status: string;
	destination: string;
	createdAt: number;
	bankCode: string;
	payoutName: string | null;
}

export async function affiliatePayoutHistory(
	db: DB,
	affiliateId: string,
	limit = 20
): Promise<AffiliatePayoutHistoryRow[]> {
	const rows = await all<AffiliatePayoutHistoryRow>(
		db,
		`SELECT id, amount, net, status, destination, created_at AS createdAt, bank_code AS bankCode, payout_name AS payoutName
		 FROM affiliate_withdrawals WHERE affiliate_id = ? ORDER BY created_at DESC LIMIT ?`,
		affiliateId,
		limit
	);
	return rows.map((row) => ({ ...row, destination: redactPhone(row.destination) }));
}

export interface AdminAffiliateSaleRow {
	id: string;
	buyer: string;
	tier: string;
	tierName: string;
	price: number;
	amount: number;
	createdAt: number;
}

export interface AdminAffiliateRow {
	id: string;
	username: string;
	referralCode: string;
	createdAt: number;
	earned: number;
	held: number;
	lifetimeEarned: number;
	lifetimeWithdrawn: number;
	salesCount: number;
	salesVolume: number;
	commissionEarned: number;
	sales: AdminAffiliateSaleRow[];
}

export async function listAffiliatesForAdmin(db: DB, limit = 200): Promise<AdminAffiliateRow[]> {
	const rows = await all<{
		id: string;
		username: string;
		referral_code: string;
		created_at: number;
		earned: number | null;
		held: number | null;
		lifetime_earned: number | null;
		lifetime_withdrawn: number | null;
		sales_count: number;
		sales_volume: number | null;
		commission_earned: number | null;
	}>(
		db,
		`SELECT a.id, a.username, a.referral_code, a.created_at,
		        ac.earned, ac.held, ac.lifetime_earned, ac.lifetime_withdrawn,
		        (SELECT COUNT(*) FROM affiliate_sales s WHERE s.affiliate_id = a.id) AS sales_count,
		        (SELECT COALESCE(SUM(s.price), 0) FROM affiliate_sales s WHERE s.affiliate_id = a.id) AS sales_volume,
		        (SELECT COALESCE(SUM(s.amount), 0) FROM affiliate_sales s WHERE s.affiliate_id = a.id) AS commission_earned
		 FROM affiliates a
		 LEFT JOIN affiliate_accounts ac ON ac.affiliate_id = a.id
		 ORDER BY a.created_at DESC, a.id ASC
		 LIMIT ?`,
		Math.min(Math.max(limit, 1), 500)
	);
	const salesRows = await all<{
		affiliate_id: string;
		id: string;
		buyer_email: string;
		tier: string;
		price: number;
		amount: number;
		created_at: number;
	}>(
		db,
		`SELECT s.affiliate_id, s.id, u.email AS buyer_email, s.tier, s.price, s.amount, s.created_at
		 FROM affiliate_sales s JOIN users u ON u.id = s.buyer_id
		 ORDER BY s.created_at DESC, s.id DESC LIMIT 1000`
	);
	const byAffiliate = new Map<string, AdminAffiliateSaleRow[]>();
	for (const s of salesRows) {
		const list = byAffiliate.get(s.affiliate_id) ?? [];
		list.push({
			id: s.id,
			buyer: redactEmail(s.buyer_email),
			tier: s.tier,
			tierName: TIER_BY_ID[s.tier as TierId]?.name ?? s.tier,
			price: s.price,
			amount: s.amount,
			createdAt: s.created_at
		});
		byAffiliate.set(s.affiliate_id, list);
	}
	return rows.map((r) => ({
		id: r.id,
		username: r.username,
		referralCode: r.referral_code,
		createdAt: r.created_at,
		earned: r.earned ?? 0,
		held: r.held ?? 0,
		lifetimeEarned: r.lifetime_earned ?? 0,
		lifetimeWithdrawn: r.lifetime_withdrawn ?? 0,
		salesCount: r.sales_count,
		salesVolume: r.sales_volume ?? 0,
		commissionEarned: r.commission_earned ?? 0,
		sales: byAffiliate.get(r.id) ?? []
	}));
}

export interface AdminAffiliateWithdrawalRow {
	id: string;
	affiliateId: string;
	username: string;
	amount: number;
	fee: number;
	net: number;
	status: string;
	destination: string;
	bankCode: string;
	payoutName: string | null;
	providerOrderNo: string | null;
	payoutError: string | null;
	createdAt: number;
	updatedAt: number;
}

export async function listAffiliateWithdrawalsForAdmin(
	db: DB,
	limit = 100
): Promise<AdminAffiliateWithdrawalRow[]> {
	const rows = await all<{
		id: string;
		affiliate_id: string;
		username: string;
		amount: number;
		fee: number;
		net: number;
		status: string;
		destination: string;
		bank_code: string;
		payout_name: string | null;
		provider_order_no: string | null;
		payout_error: string | null;
		created_at: number;
		updated_at: number;
	}>(
		db,
		`SELECT w.id, w.affiliate_id, a.username, w.amount, w.fee, w.net, w.status,
		        w.destination, w.bank_code, w.payout_name, w.provider_order_no, w.payout_error,
		        w.created_at, w.updated_at
		 FROM affiliate_withdrawals w JOIN affiliates a ON a.id = w.affiliate_id
		 ORDER BY CASE WHEN w.status IN ('REQUESTED', 'PROCESSING') THEN 0 ELSE 1 END,
		          w.created_at DESC, w.id ASC
		 LIMIT ?`,
		Math.min(Math.max(limit, 1), 500)
	);
	return rows.map((r) => ({
		id: r.id,
		affiliateId: r.affiliate_id,
		username: r.username,
		amount: r.amount,
		fee: r.fee,
		net: r.net,
		status: r.status,
		destination: r.destination,
		bankCode: r.bank_code,
		payoutName: r.payout_name,
		providerOrderNo: r.provider_order_no,
		payoutError: r.payout_error,
		createdAt: r.created_at,
		updatedAt: r.updated_at
	}));
}
