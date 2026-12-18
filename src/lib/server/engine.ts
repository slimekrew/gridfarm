/**
 * The money engine.
 *
 * Two buckets:
 *   `available` (legacy "Credit") — unused by checkout; overpayments and promo
 *                                    credits land in `earned` so they are cashable.
 *   `earned`                      — farm income, referral commission, overpayment
 *                                    credits. The only bucket the wallet spends.
 * Withdrawals name their `source`, so a cancel or reject restores the right bucket.
 *
 * Invariants:
 *  - `accounts` is the truth; `ledger` is the audit trail written beside it.
 *  - Every mutation that could go negative is a guarded UPDATE whose WHERE clause
 *    re-asserts the precondition, then checked via `meta.changes`.
 *  - A farm pays its first credit 24h after purchase, then once per 24h window.
 *    `next_payout_at` carries the clock, so a missed sweep is caught up, never
 *    double-paid: the farm row is claimed under `days_credited = ?` before cash moves.
 *  - Referral commission is 10% of any tier price, credited to the inviter's earned
 *    balance at the moment the invited account buys.
 */

import type { DB } from './db';
import { all, first, guardedUpdate, newId, recordLedger, run } from './db';
import { dayKey, addDays, manilaDayBounds, manilaHour, redactPhone } from '#lib/format';
import {
	PAYOUT_INTERVAL_MS,
	REFERRAL,
	TIER_BY_ID,
	WITHDRAW,
	feeFor,
	netOf,
	type TierId
} from '#lib/config';
import type { BankCode } from '#lib/banks';
import { creditAffiliateSale } from './affiliates';
import { sendWithdrawalViaGkas } from './payouts';

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

interface FarmRow {
	id: string;
	user_id: string;
	tier: string;
	price: number;
	daily: number;
	days: number;
	started_day: string;
	expires_day: string;
	days_credited: number;
	next_payout_at: number | null;
	last_payout_at: number | null;
	status: string;
}

export interface FarmView {
	id: string;
	tier: TierId;
	price: number;
	daily: number;
	days: number;
	daysCredited: number;
	day: number;
	startedDay: string;
	expiresDay: string;
	nextPayoutAt: number | null;
	status: string;
}

function toFarmView(row: FarmRow): FarmView {
	return {
		id: row.id,
		tier: row.tier as TierId,
		price: row.price,
		daily: row.daily,
		days: row.days,
		daysCredited: row.days_credited,
		day: Math.min(row.days, row.days_credited + 1),
		startedDay: row.started_day,
		expiresDay: row.expires_day,
		nextPayoutAt: row.next_payout_at,
		status: row.status
	};
}

export async function listFarms(db: DB, userId: string): Promise<FarmView[]> {
	const rows = await all<FarmRow>(
		db,
		`SELECT * FROM farms WHERE user_id = ? AND status = 'ACTIVE' ORDER BY started_day, rowid`,
		userId
	);
	return rows.map(toFarmView);
}

export async function activeSlotCounts(db: DB, userId: string): Promise<Record<string, number>> {
	const rows = await all<{ tier: string; n: number }>(
		db,
		`SELECT tier, COUNT(*) AS n FROM farms WHERE user_id = ? AND status = 'ACTIVE' GROUP BY tier`,
		userId
	);
	const counts: Record<string, number> = {};
	for (const r of rows) counts[r.tier] = r.n;
	return counts;
}

export interface AccrualSummary {
	farms: number;
	credited: number;
	expired: number;
}

/**
 * Pays every farm whose 24h window has opened.
 *
 * The farm row is claimed first under its observed `days_credited`; only when that
 * guarded UPDATE matches does the balance move. A cron sweep racing a page load
 * therefore loses cleanly instead of paying twice.
 */
export async function accrueFarms(db: DB, userId?: string): Promise<AccrualSummary> {
	const now = Date.now();
	const base = `SELECT * FROM farms
		WHERE status = 'ACTIVE' AND next_payout_at IS NOT NULL AND next_payout_at <= ?`;
	const rows = userId
		? await all<FarmRow>(db, `${base} AND user_id = ? ORDER BY next_payout_at LIMIT 40`, now, userId)
		: await all<FarmRow>(db, `${base} ORDER BY next_payout_at LIMIT 500`, now);

	const summary: AccrualSummary = { farms: 0, credited: 0, expired: 0 };

	for (const farm of rows) {
		const remaining = farm.days - farm.days_credited;
		if (remaining <= 0) {
			await run(db, `UPDATE farms SET status = 'EXPIRED' WHERE id = ? AND status = 'ACTIVE'`, farm.id);
			summary.expired += 1;
			continue;
		}

		// A gap of several days is credited once per missed window, capped at the
		// remaining term so an outage can never overpay a farm.
		const missed = Math.floor((now - (farm.next_payout_at ?? now)) / PAYOUT_INTERVAL_MS) + 1;
		const windows = Math.min(remaining, Math.max(1, missed));
		const amount = windows * farm.daily;
		const nextAt = (farm.next_payout_at ?? now) + windows * PAYOUT_INTERVAL_MS;
		const done = farm.days_credited + windows >= farm.days;

		const claimed = await guardedUpdate(
			db,
			`UPDATE farms
			 SET days_credited = days_credited + ?, next_payout_at = ?, last_payout_at = ?, status = ?
			 WHERE id = ? AND status = 'ACTIVE' AND days_credited = ?`,
			windows,
			nextAt,
			now,
			done ? 'EXPIRED' : 'ACTIVE',
			farm.id,
			farm.days_credited
		);
		if (!claimed) continue;

		await db.batch([
			db
				.prepare(
					`UPDATE accounts
					 SET earned = earned + ?, lifetime_earned = lifetime_earned + ?
					 WHERE user_id = ?`
				)
				.bind(amount, amount, farm.user_id),
			db
				.prepare(
					`INSERT INTO ledger (id, user_id, kind, amount, ref, note, created_at)
					 VALUES (?, ?, 'EARN', ?, ?, ?, ?)`
				)
				.bind(newId('led'), farm.user_id, amount, farm.id, `${windows} day payout`, now)
		]);

		summary.farms += 1;
		summary.credited += amount;
		if (done) summary.expired += 1;
	}

	return summary;
}

export interface GrantFarmResult {
	granted: boolean;
	alreadyGranted: boolean;
	referralPaid: number;
	farms: number;
}

/**
 * Grants one farm after its GKAS payment has been confirmed. Slot cap is
 * enforced inside the INSERT; `payment_order_id` is unique, so replaying a
 * settlement can never create two farms for the same payment.
 */
export async function grantFarmPaid(
	db: DB,
	userId: string,
	tierId: string,
	paymentOrderId: string,
	providerOrderNo: string | null
): Promise<GrantFarmResult> {
	const tier = TIER_BY_ID[tierId as TierId];
	if (!tier) return { granted: false, alreadyGranted: false, referralPaid: 0, farms: 0 };

	const existing = await first<{ id: string }>(
		db,
		'SELECT id FROM farms WHERE payment_order_id = ?',
		paymentOrderId
	);
	if (existing) {
		const count = await first<{ n: number }>(
			db,
			`SELECT COUNT(*) AS n FROM farms WHERE user_id = ? AND status = 'ACTIVE' AND tier = ?`,
			userId,
			tier.id
		);
		return { granted: true, alreadyGranted: true, referralPaid: 0, farms: count?.n ?? 0 };
	}

	const now = Date.now();
	const today = dayKey();
	const farmId = newId('frm');
	const firstPayout = now + PAYOUT_INTERVAL_MS;

	let inserted = false;
	try {
		inserted = await guardedUpdate(
			db,
			`INSERT INTO farms (id, user_id, tier, price, daily, days, started_day, expires_day,
			                    days_credited, next_payout_at, status, payment_order_id)
			 SELECT ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'ACTIVE', ?
			 WHERE NOT EXISTS (SELECT 1 FROM farms WHERE payment_order_id = ?)
			 AND (SELECT COUNT(*) FROM farms WHERE user_id = ? AND status = 'ACTIVE' AND tier = ?) < ?`,
			farmId,
			userId,
			tier.id,
			tier.price,
			tier.daily,
			tier.days,
			today,
			addDays(today, tier.days),
			firstPayout,
			paymentOrderId,
			paymentOrderId,
			userId,
			tier.id,
			tier.slots
		);
	} catch {
		// A concurrent settlement inserted the same payment_order_id first.
		const race = await first<{ id: string }>(db, 'SELECT id FROM farms WHERE payment_order_id = ?', paymentOrderId);
		if (race) {
			const count = await first<{ n: number }>(
				db,
				`SELECT COUNT(*) AS n FROM farms WHERE user_id = ? AND status = 'ACTIVE' AND tier = ?`,
				userId,
				tier.id
			);
			return { granted: true, alreadyGranted: true, referralPaid: 0, farms: count?.n ?? 0 };
		}
		return { granted: false, alreadyGranted: false, referralPaid: 0, farms: 0 };
	}

	if (!inserted) {
		const race = await first<{ id: string }>(db, 'SELECT id FROM farms WHERE payment_order_id = ?', paymentOrderId);
		if (race) {
			const count = await first<{ n: number }>(
				db,
				`SELECT COUNT(*) AS n FROM farms WHERE user_id = ? AND status = 'ACTIVE' AND tier = ?`,
				userId,
				tier.id
			);
			return { granted: true, alreadyGranted: true, referralPaid: 0, farms: count?.n ?? 0 };
		}
		return { granted: false, alreadyGranted: false, referralPaid: 0, farms: 0 };
	}

	const referralPaid = await payReferral(db, userId, tier.id, tier.price, now);
	await creditAffiliateSale(db, userId, tier.id, tier.price, farmId, paymentOrderId, now);
	await recordLedger(
		db,
		userId,
		'FARM_PURCHASE',
		0,
		paymentOrderId,
		`${tier.name} farm paid via GCash${providerOrderNo ? ` · ${providerOrderNo}` : ''}`
	);

	const farms = await first<{ n: number }>(
		db,
		`SELECT COUNT(*) AS n FROM farms WHERE user_id = ? AND status = 'ACTIVE' AND tier = ?`,
		userId,
		tier.id
	);

	return { granted: true, alreadyGranted: false, referralPaid, farms: farms?.n ?? 0 };
}

/** 10% of the tier price, straight into the inviter's earned balance. */
async function payReferral(
	db: DB,
	buyerId: string,
	tierId: string,
	price: number,
	now: number
): Promise<number> {
	const buyer = await first<{ referred_by: string | null }>(db, 'SELECT referred_by FROM users WHERE id = ?', buyerId);
	const inviter = buyer?.referred_by;
	if (!inviter || inviter === buyerId) return 0;

	const amount = Math.floor(price * REFERRAL.rate);
	if (amount <= 0) return 0;

	await db.batch([
		db
			.prepare(
				`INSERT INTO commissions (id, inviter_id, buyer_id, tier, base, rate, amount, created_at)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
			)
			.bind(newId('com'), inviter, buyerId, tierId, price, Math.round(REFERRAL.rate * 100), amount, now),
		db.prepare('UPDATE accounts SET earned = earned + ? WHERE user_id = ?').bind(amount, inviter),
		db
			.prepare('UPDATE users SET referral_earned = referral_earned + ? WHERE id = ?')
			.bind(amount, inviter),
		db
			.prepare(
				`INSERT INTO ledger (id, user_id, kind, amount, ref, note, created_at)
				 VALUES (?, ?, 'REFERRAL', ?, ?, 'Referral commission', ?)`
			)
			.bind(newId('led'), inviter, amount, `buyer:${buyerId}`, now)
	]);

	return amount;
}

export type WithdrawSource = 'earned' | 'credit';

export interface OpenWithdrawal {
	id: string;
	amount: number;
	net: number;
	status: string;
	source: WithdrawSource;
	createdAt: number;
	bankCode?: string;
}

export interface WithdrawState {
	/** Orders still open — requested or processing. */
	open: OpenWithdrawal[];
	lastAt: number | null;
	hasFarm: boolean;
	dailyCount: number;
	dailyLimit: number;
	windowOpen: boolean;
	canRequest: boolean;
	reason: string | null;
}

/** Message shown outside the 11:00–23:00 Asia/Manila cash-out window. */
export function cashoutClosedMessage(now: number = Date.now()): string {
	return manilaHour(now) >= WITHDRAW.windowEndHour
		? 'You can cash out again tomorrow at 11am, ph time.'
		: 'You can withdraw later at 11am.';
}

export function isCashoutWindowOpen(now: number = Date.now()): boolean {
	const hour = manilaHour(now);
	return hour >= WITHDRAW.windowStartHour && hour < WITHDRAW.windowEndHour;
}

export async function withdrawState(db: DB, userId: string, now: number = Date.now()): Promise<WithdrawState> {
	const bounds = manilaDayBounds(now);
	const [openOrders, last, farmCount, account, dailyCount] = await Promise.all([
		all<{ id: string; amount: number; net: number; status: string; source: string; created_at: number; bank_code: string }>(
			db,
			`SELECT id, amount, net, status, source, created_at, bank_code FROM withdrawals
			 WHERE user_id = ? AND status IN ('REQUESTED', 'PROCESSING')
			 ORDER BY created_at DESC LIMIT 6`,
			userId
		),
		first<{ created_at: number }>(
			db,
			'SELECT created_at FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
			userId
		),
		first<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM farms WHERE user_id = ?', userId),
		first<{ earned: number }>(db, 'SELECT earned FROM accounts WHERE user_id = ?', userId),
		first<{ n: number }>(
			db,
			`SELECT COUNT(*) AS n FROM withdrawals
			 WHERE user_id = ? AND created_at >= ? AND created_at < ?
			   AND status NOT IN ('CANCELLED', 'REJECTED')`,
			userId,
			bounds.start,
			bounds.end
		)
	]);

	const hasFarm = (farmCount?.n ?? 0) > 0;
	const enoughEarned = (account?.earned ?? 0) >= WITHDRAW.min;
	const count = dailyCount?.n ?? 0;
	const windowOpen = isCashoutWindowOpen(now);

	let reason: string | null = null;
	if (!hasFarm) reason = 'Plant at least one farm before cashing out.';
	else if (!enoughEarned) reason = `You need at least ₱${WITHDRAW.min} earned to cash out.`;
	else if (!windowOpen) reason = cashoutClosedMessage(now);
	else if (count >= WITHDRAW.dailyLimit) {
		reason = `You have reached the ${WITHDRAW.dailyLimit} withdrawals limit for today. You can cash out again tomorrow at 11am, ph time.`;
	}

	return {
		open: openOrders.map((row) => ({
			id: row.id,
			amount: row.amount,
			net: row.net,
			status: row.status,
			source: row.source === 'credit' ? 'credit' : 'earned',
			createdAt: row.created_at,
			bankCode: row.bank_code
		})),
		lastAt: last?.created_at ?? null,
		hasFarm,
		dailyCount: count,
		dailyLimit: WITHDRAW.dailyLimit,
		windowOpen,
		canRequest: reason === null,
		reason
	};
}

/** Returns held money to the bucket it came from. A wrong column here mints money. */
async function restoreHold(db: DB, userId: string, source: WithdrawSource, amount: number) {
	await run(
		db,
		source === 'credit'
			? 'UPDATE accounts SET available = available + ?, held = held - ? WHERE user_id = ?'
			: 'UPDATE accounts SET earned = earned + ?, held = held - ? WHERE user_id = ?',
		amount,
		amount,
		userId
	);
}

/** Withdrawals name their bucket. Credit drains `available`, earned drains `earned`. */
export async function requestWithdrawal(
	db: DB,
	userId: string,
	amount: number,
	destination: string,
	source: WithdrawSource = 'earned',
	now: number = Date.now(),
	bankCode: BankCode = 'GCASH',
	accountName: string | null = null
): Promise<Result<{ id: string; net: number; fee: number }>> {
	if (!Number.isInteger(amount)) return { ok: false, error: 'Whole pesos only.' };
	if (amount < WITHDRAW.min) return { ok: false, error: `Minimum payout is ₱${WITHDRAW.min}.` };
	if (amount > WITHDRAW.max) return { ok: false, error: `Maximum payout is ₱${WITHDRAW.max}.` };

	const state = await withdrawState(db, userId, now);
	if (!state.canRequest) return { ok: false, error: state.reason ?? 'Payout not available yet.' };

	const fee = feeFor(amount);
	const net = netOf(amount);
	const id = newId('wdr');
	const bounds = manilaDayBounds(now);

	// Hold, not debit. The amount leaves its bucket immediately so it cannot be
	// requested twice, and sits in `held` until an admin sends or rejects it.
	const held = await guardedUpdate(
		db,
		source === 'credit'
			? 'UPDATE accounts SET available = available - ?, held = held + ? WHERE user_id = ? AND available >= ?'
			: 'UPDATE accounts SET earned = earned - ?, held = held + ? WHERE user_id = ? AND earned >= ?',
		amount,
		amount,
		userId,
		amount
	);
	if (!held) {
		return {
			ok: false,
			error: source === 'credit' ? 'Not enough credit balance.' : 'Not enough earned balance.'
		};
	}

	try {
		// Up to WITHDRAW.dailyLimit live requests per Asia/Manila day, re-asserted
		// in the INSERT so concurrent requests cannot exceed the cap. Cancelled
		// and rejected requests release their daily slot.
		const created = await guardedUpdate(
			db,
			`INSERT INTO withdrawals (id, user_id, amount, fee, net, status, destination, source, created_at, updated_at, bank_code, payout_name)
			 SELECT ?, ?, ?, ?, ?, 'REQUESTED', ?, ?, ?, ?, ?, ?
			 WHERE EXISTS (SELECT 1 FROM farms WHERE user_id = ?)
			 AND (SELECT COUNT(*) FROM withdrawals
			      WHERE user_id = ? AND created_at >= ? AND created_at < ?
			        AND status NOT IN ('CANCELLED', 'REJECTED')) < ?`,
			id,
			userId,
			amount,
			fee,
			net,
			destination,
			source,
			now,
			now,
			bankCode,
			accountName,
			userId,
			userId,
			bounds.start,
			bounds.end,
			WITHDRAW.dailyLimit
		);
		if (!created) {
			await restoreHold(db, userId, source, amount);
			const after = await withdrawState(db, userId, now);
			return { ok: false, error: after.reason ?? 'Payout not available yet.' };
		}
		await recordLedger(
			db,
			userId,
			'WITHDRAW_HOLD',
			-amount,
			id,
			source === 'credit' ? 'Payout requested from credit' : 'Payout requested'
		);
	} catch {
		// Release the hold and remove any half-created order so funds cannot strand.
		await run(
			db,
			`UPDATE withdrawals SET status = 'CANCELLED', updated_at = ? WHERE id = ? AND status = 'REQUESTED'`,
			Date.now(),
			id
		).catch(() => {});
		await restoreHold(db, userId, source, amount);
		return { ok: false, error: 'Could not create the payout. Try again.' };
	}

	return { ok: true, data: { id, net, fee } };
}

export async function cancelWithdrawal(db: DB, userId: string, id: string): Promise<Result<null>> {
	const row = await first<{ amount: number; status: string; source: string }>(
		db,
		'SELECT amount, status, source FROM withdrawals WHERE id = ? AND user_id = ?',
		id,
		userId
	);
	if (!row) return { ok: false, error: 'Payout not found.' };
	if (row.status !== 'REQUESTED') return { ok: false, error: 'Too late to cancel — already processing.' };

	const updated = await guardedUpdate(
		db,
		`UPDATE withdrawals SET status = 'CANCELLED', updated_at = ?
		 WHERE id = ? AND status = 'REQUESTED' AND sending_at IS NULL`,
		Date.now(),
		id
	);
	if (!updated) return { ok: false, error: 'That payout already moved.' };

	await restoreHold(db, userId, row.source === 'credit' ? 'credit' : 'earned', row.amount);
	await recordLedger(db, userId, 'WITHDRAW_RELEASE', row.amount, id, 'Payout cancelled');
	return { ok: true, data: null };
}

/** Admin transition: REQUESTED → PROCESSING → SENT, or REQUESTED/PROCESSING → REJECTED. */
export async function adminAdvance(
	db: DB,
	id: string,
	action: 'approve' | 'pay' | 'send' | 'reject'
): Promise<Result<{ status: string }>> {
	const row = await first<{
		id: string;
		user_id: string;
		amount: number;
		net: number;
		status: string;
		source: string;
	}>(db, 'SELECT id, user_id, amount, net, status, source FROM withdrawals WHERE id = ?', id);
	if (!row) return { ok: false, error: 'Payout not found.' };

	const now = Date.now();

	if (action === 'approve') {
		if (row.status !== 'REQUESTED') return { ok: false, error: 'Only requested payouts can be marked processing.' };
		const ok = await guardedUpdate(
			db,
			`UPDATE withdrawals SET status = 'PROCESSING', updated_at = ? WHERE id = ? AND status = 'REQUESTED'`,
			now,
			id
		);
		return ok ? { ok: true, data: { status: 'PROCESSING' } } : { ok: false, error: 'State changed.' };
	}

	if (action === 'pay') {
		if (row.status !== 'PROCESSING') {
			return { ok: false, error: 'Mark the payout processing first.' };
		}
		// Final step: submit to GKAS Pay-Out. A gateway failure leaves the row
		// PROCESSING with `payout_error` set so the admin can retry or settle manually.
		const sent = await sendWithdrawalViaGkas(db, id);
		if (!sent.ok) return { ok: false, error: sent.error };
		return { ok: true, data: { status: sent.status } };
	}

	if (action === 'send') {
		if (row.status !== 'PROCESSING' && row.status !== 'REQUESTED') {
			return { ok: false, error: 'Only approved payouts can be sent.' };
		}
		// A payout already submitted to GKAS must settle through its webhook, never
		// through a manual mark-sent: releasing the hold here would pay twice.
		const ok = await guardedUpdate(
			db,
			`UPDATE withdrawals SET status = 'SENT', updated_at = ?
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
			`UPDATE accounts SET held = held - ?, lifetime_withdrawn = lifetime_withdrawn + ? WHERE user_id = ?`,
			row.amount,
			row.net,
			row.user_id
		);
		await recordLedger(
			db,
			row.user_id,
			'WITHDRAW_SENT',
			-row.amount,
			id,
			`Payout sent (net ₱${row.net})`
		);
		return { ok: true, data: { status: 'SENT' } };
	}

	// reject
	if (row.status === 'SENT' || row.status === 'REJECTED' || row.status === 'CANCELLED') {
		return { ok: false, error: 'That payout is already final.' };
	}
	// A payout with a provider order number is in GKAS's hands; returning the hold
	// while the gateway can still pay out would refund and pay at the same time.
	const inFlight = await first<{ provider_order_no: string | null; sending_at: number | null }>(
		db,
		'SELECT provider_order_no, sending_at FROM withdrawals WHERE id = ?',
		id
	);
	if (inFlight?.provider_order_no || inFlight?.sending_at) {
		return {
			ok: false,
			error: 'This payout is in GKAS\'s hands. Wait for the payout webhook to settle it.'
		};
	}
	const ok = await guardedUpdate(
		db,
		`UPDATE withdrawals SET status = 'REJECTED', updated_at = ?
		 WHERE id = ? AND status IN ('REQUESTED', 'PROCESSING')
		   AND provider_order_no IS NULL AND sending_at IS NULL`,
		now,
		id
	);
	if (!ok) return { ok: false, error: 'State changed.' };

	await restoreHold(db, row.user_id, row.source === 'credit' ? 'credit' : 'earned', row.amount);
	await recordLedger(db, row.user_id, 'WITHDRAW_RELEASE', row.amount, id, 'Payout rejected — funds returned');
	return { ok: true, data: { status: 'REJECTED' } };
}

export interface SettleSummary {
	day: string;
	farms: number;
	credited: number;
	expired: number;
}

/**
 * Global sweep. Idempotent by construction: each farm is claimed under its own
 * `days_credited`, so overlapping sweeps cannot double-pay.
 */
export async function runDailyTick(db: DB): Promise<SettleSummary> {
	const summary = await accrueFarms(db);

	// A farm whose term is over should not linger as ACTIVE even if its clock
	// stopped ticking. The guarded claim above handles the normal path; this
	// catches rows left behind by an interrupted run.
	await run(
		db,
		`UPDATE farms SET status = 'EXPIRED'
		 WHERE status = 'ACTIVE' AND days_credited >= days`
	);

	return { day: dayKey(), farms: summary.farms, credited: summary.credited, expired: summary.expired };
}

export interface QueueRow {
	id: string;
	userId: string;
	email: string;
	amount: number;
	fee: number;
	net: number;
	status: string;
	destination: string;
	source: WithdrawSource;
	createdAt: number;
	review: boolean;
}

export async function adminQueue(db: DB): Promise<QueueRow[]> {
	const rows = await all<{
		id: string;
		user_id: string;
		email: string;
		amount: number;
		fee: number;
		net: number;
		status: string;
		destination: string;
		source: string;
		created_at: number;
	}>(
		db,
		`SELECT w.id, w.user_id, u.email, w.amount, w.fee, w.net, w.status, w.destination, w.source, w.created_at
		 FROM withdrawals w JOIN users u ON u.id = w.user_id
		 WHERE w.status IN ('REQUESTED', 'PROCESSING')
		 ORDER BY w.amount DESC, w.created_at ASC`
	);
	return rows.map((r) => ({
		id: r.id,
		userId: r.user_id,
		email: r.email,
		amount: r.amount,
		fee: r.fee,
		net: r.net,
		status: r.status,
		destination: r.destination,
		source: r.source === 'credit' ? 'credit' : 'earned',
		createdAt: r.created_at,
		review: r.amount > WITHDRAW.manualReviewAbove
	}));
}

export interface PayoutHistoryRow {
	id: string;
	amount: number;
	net: number;
	status: string;
	destination: string;
	source: WithdrawSource;
	createdAt: number;
	bankCode: string;
	payoutName: string | null;
}

export async function payoutHistory(db: DB, userId: string, limit = 20): Promise<PayoutHistoryRow[]> {
	const rows = await all<PayoutHistoryRow>(
		db,
		`SELECT id, amount, net, status, destination, source, created_at AS createdAt,
		        bank_code, payout_name
		 FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
		userId,
		limit
	);
	return rows.map((row) => ({ ...row, destination: redactPhone(row.destination) }));
}

export interface LedgerRow {
	kind: string;
	amount: number;
	note: string | null;
	createdAt: number;
}

export async function recentLedger(db: DB, userId: string, limit = 12): Promise<LedgerRow[]> {
	return all<LedgerRow>(
		db,
		`SELECT kind, amount, note, created_at AS createdAt
		 FROM ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
		userId,
		limit
	);
}

export interface ReferralStats {
	invitees: Array<{ email: string; joinedAt: number; bought: number; commission: number }>;
	invited: number;
	active: number;
	earned: number;
}

export async function referralStats(db: DB, userId: string): Promise<ReferralStats> {
	const invitees = await all<{ email: string; created_at: number; bought: number; commission: number }>(
		db,
		`SELECT u.email, u.created_at,
		        COALESCE((SELECT SUM(f.price) FROM farms f WHERE f.user_id = u.id), 0) AS bought,
		        COALESCE((SELECT SUM(c.amount) FROM commissions c WHERE c.buyer_id = u.id AND c.inviter_id = ?), 0) AS commission
		 FROM users u WHERE u.referred_by = ?
		 ORDER BY u.created_at DESC LIMIT 50`,
		userId,
		userId
	);

	return {
		invitees: invitees.map((r) => ({
			email: r.email,
			joinedAt: r.created_at,
			bought: r.bought,
			commission: r.commission
		})),
		invited: invitees.length,
		active: invitees.filter((r) => r.bought > 0).length,
		earned: invitees.reduce((sum, r) => sum + r.commission, 0)
	};
}
