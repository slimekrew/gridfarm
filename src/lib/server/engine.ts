/**
 * The money engine.
 *
 * Invariants:
 *  - `accounts` is the truth; `ledger` is the audit trail written beside it.
 *  - Every mutation that could go negative is a guarded UPDATE whose WHERE clause
 *    re-asserts the precondition, then checked via `meta.changes`.
 *  - Settlement runs once per day key; `runs` makes a replayed tick a no-op.
 *  - Earnings accrue into `pending`, then move to `available` on the next tick.
 *    That T+1 lag is what makes day two the first cashable day for every tier.
 */

import type { DB } from './db';
import { all, first, guardedUpdate, newId, recordLedger, run } from './db';
import { dayKey, daysBetween, addDays } from '#lib/format';
import { TIER_BY_ID, WITHDRAW, feeFor, netOf, type TierId } from '#lib/config';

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

/** Simulated top-up. A real build swaps this for a payment-provider webhook. */
export async function deposit(db: DB, userId: string, amount: number): Promise<Result<{ available: number }>> {
	if (!Number.isInteger(amount) || amount <= 0) return { ok: false, error: 'Enter a whole peso amount.' };
	if (amount > 200_000) return { ok: false, error: 'Single top-up is capped at ₱200,000.' };

	const now = Date.now();
	await db.batch([
		db
			.prepare(
				`UPDATE accounts SET available = available + ?, lifetime_deposited = lifetime_deposited + ?
				 WHERE user_id = ?`
			)
			.bind(amount, amount, userId),
		db
			.prepare(
				`INSERT INTO ledger (id, user_id, kind, amount, ref, note, created_at)
				 VALUES (?, ?, 'DEPOSIT', ?, NULL, 'Top-up', ?)`
			)
			.bind(newId('led'), userId, amount, now)
	]);

	const account = await first<{ available: number }>(db, 'SELECT available FROM accounts WHERE user_id = ?', userId);
	return { ok: true, data: { available: account?.available ?? 0 } };
}

export async function purchase(
	db: DB,
	userId: string,
	tierId: string
): Promise<Result<{ farms: number; upgradeCreditUsed: number }>> {
	const tier = TIER_BY_ID[tierId as TierId];
	if (!tier) return { ok: false, error: 'Unknown tier.' };

	const counts = await activeSlotCounts(db, userId);
	const used = counts[tier.id] ?? 0;
	if (used >= tier.slots) return { ok: false, error: `All ${tier.slots} ${tier.name} slots are full.` };

	const account = await first<{ available: number; upgrade_credit: number }>(
		db,
		'SELECT available, upgrade_credit FROM accounts WHERE user_id = ?',
		userId
	);
	if (!account) return { ok: false, error: 'Account not found.' };

	// Upgrade credit only ever discounts a purchase. It never becomes cash.
	const creditUsed = tier.id === 't2' ? Math.min(account.upgrade_credit, 25) : 0;
	const charge = tier.price - creditUsed;
	if (account.available < charge) {
		return { ok: false, error: `You need ${charge - account.available} more in balance for this farm.` };
	}

	const today = dayKey();
	const now = Date.now();
	const farmId = newId('frm');

	const statements = [
		db
			.prepare(
				`UPDATE accounts
				 SET available = available - ?, upgrade_credit = upgrade_credit - ?
				 WHERE user_id = ? AND available >= ? AND upgrade_credit >= ?`
			)
			.bind(charge, creditUsed, userId, charge, creditUsed),
		db
			.prepare(
				`INSERT INTO farms (id, user_id, tier, price, daily, days, started_day, expires_day, days_credited, status)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'ACTIVE')`
			)
			.bind(farmId, userId, tier.id, tier.price, tier.daily, tier.days, today, addDays(today, tier.days)),
		db
			.prepare(
				`INSERT INTO ledger (id, user_id, kind, amount, ref, note, created_at)
				 VALUES (?, ?, 'PURCHASE', ?, ?, ?, ?)`
			)
			.bind(newId('led'), userId, -charge, farmId, `${tier.name} farm`, now)
	];

	if (creditUsed > 0) {
		statements.push(
			db
				.prepare(
					`INSERT INTO ledger (id, user_id, kind, amount, ref, note, created_at)
					 VALUES (?, ?, 'UPGRADE_CREDIT', ?, ?, 'Upgrade credit applied', ?)`
				)
				.bind(newId('led'), userId, -creditUsed, farmId, now)
		);
	}

	const results = await db.batch(statements);
	// The guarded UPDATE is statement 0; anything else means the balance moved under us.
	if ((results[0].meta?.changes ?? 0) !== 1) {
		return { ok: false, error: 'Balance changed while buying. Try again.' };
	}

	await evaluateBonuses(db, userId);
	const farms = await first<{ n: number }>(
		db,
		`SELECT COUNT(*) AS n FROM farms WHERE user_id = ? AND status = 'ACTIVE' AND tier = ?`,
		userId,
		tier.id
	);
	return { ok: true, data: { farms: farms?.n ?? 0, upgradeCreditUsed: creditUsed } };
}

export interface WithdrawState {
	pending: { id: string; amount: number; net: number; status: string; createdAt: number } | null;
	lastAt: number | null;
	nextEligibleAt: number | null;
	canRequest: boolean;
	reason: string | null;
}

export async function withdrawState(db: DB, userId: string): Promise<WithdrawState> {
	const pending = await first<{ id: string; amount: number; net: number; status: string; created_at: number }>(
		db,
		`SELECT id, amount, net, status, created_at FROM withdrawals
		 WHERE user_id = ? AND status IN ('REQUESTED', 'PROCESSING')
		 ORDER BY created_at DESC LIMIT 1`,
		userId
	);
	const last = await first<{ created_at: number }>(
		db,
		'SELECT created_at FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
		userId
	);

	const lastAt = last?.created_at ?? null;
	const nextEligibleAt = lastAt ? lastAt + WITHDRAW.cooldownHours * 3_600_000 : null;

	let reason: string | null = null;
	if (pending) reason = 'You already have a payout in flight.';
	else if (nextEligibleAt && Date.now() < nextEligibleAt) reason = 'Next payout opens in less than 48 hours.';

	return {
		pending: pending
			? {
					id: pending.id,
					amount: pending.amount,
					net: pending.net,
					status: pending.status,
					createdAt: pending.created_at
				}
			: null,
		lastAt,
		nextEligibleAt,
		canRequest: reason === null,
		reason
	};
}

export async function requestWithdrawal(
	db: DB,
	userId: string,
	amount: number,
	destination: string
): Promise<Result<{ id: string; net: number; fee: number }>> {
	if (!Number.isInteger(amount)) return { ok: false, error: 'Whole pesos only.' };
	if (amount < WITHDRAW.min) return { ok: false, error: `Minimum payout is ₱${WITHDRAW.min}.` };
	if (amount > WITHDRAW.max) return { ok: false, error: `Maximum payout is ₱${WITHDRAW.max}.` };

	const state = await withdrawState(db, userId);
	if (!state.canRequest) return { ok: false, error: state.reason ?? 'Payout not available yet.' };

	const fee = feeFor(amount);
	const net = netOf(amount);
	const id = newId('wdr');
	const now = Date.now();

	// Hold, not debit. The amount leaves `available` immediately so it cannot be
	// requested twice, and sits in `held` until an admin sends or rejects it.
	const held = await guardedUpdate(
		db,
		'UPDATE accounts SET available = available - ?, held = held + ? WHERE user_id = ? AND available >= ?',
		amount,
		amount,
		userId,
		amount
	);
	if (!held) return { ok: false, error: 'Not enough available balance.' };

	try {
		await run(
			db,
			`INSERT INTO withdrawals (id, user_id, amount, fee, net, status, destination, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, 'REQUESTED', ?, ?, ?)`,
			id,
			userId,
			amount,
			fee,
			net,
			destination,
			now,
			now
		);
		await recordLedger(db, userId, 'WITHDRAW_HOLD', -amount, id, 'Payout requested');
	} catch {
		// Release the hold so a failed insert cannot strand the funds.
		await run(db, 'UPDATE accounts SET available = available + ?, held = held - ? WHERE user_id = ?', amount, amount, userId);
		return { ok: false, error: 'Could not create the payout. Try again.' };
	}

	return { ok: true, data: { id, net, fee } };
}

export async function cancelWithdrawal(db: DB, userId: string, id: string): Promise<Result<null>> {
	const row = await first<{ amount: number; status: string }>(
		db,
		'SELECT amount, status FROM withdrawals WHERE id = ? AND user_id = ?',
		id,
		userId
	);
	if (!row) return { ok: false, error: 'Payout not found.' };
	if (row.status !== 'REQUESTED') return { ok: false, error: 'Too late to cancel — already processing.' };

	const updated = await guardedUpdate(
		db,
		`UPDATE withdrawals SET status = 'CANCELLED', updated_at = ? WHERE id = ? AND status = 'REQUESTED'`,
		Date.now(),
		id
	);
	if (!updated) return { ok: false, error: 'That payout already moved.' };

	await run(db, 'UPDATE accounts SET available = available + ?, held = held - ? WHERE user_id = ?', row.amount, row.amount, userId);
	await recordLedger(db, userId, 'WITHDRAW_RELEASE', row.amount, id, 'Payout cancelled');
	return { ok: true, data: null };
}

/** Admin transition: REQUESTED → PROCESSING → SENT, or REQUESTED/PROCESSING → REJECTED. */
export async function adminAdvance(
	db: DB,
	id: string,
	action: 'approve' | 'send' | 'reject'
): Promise<Result<{ status: string }>> {
	const row = await first<{ id: string; user_id: string; amount: number; net: number; status: string }>(
		db,
		'SELECT id, user_id, amount, net, status FROM withdrawals WHERE id = ?',
		id
	);
	if (!row) return { ok: false, error: 'Payout not found.' };

	const now = Date.now();

	if (action === 'approve') {
		if (row.status !== 'REQUESTED') return { ok: false, error: 'Only requested payouts can be approved.' };
		const ok = await guardedUpdate(
			db,
			`UPDATE withdrawals SET status = 'PROCESSING', updated_at = ? WHERE id = ? AND status = 'REQUESTED'`,
			now,
			id
		);
		return ok ? { ok: true, data: { status: 'PROCESSING' } } : { ok: false, error: 'State changed.' };
	}

	if (action === 'send') {
		if (row.status !== 'PROCESSING' && row.status !== 'REQUESTED') {
			return { ok: false, error: 'Only approved payouts can be sent.' };
		}
		const ok = await guardedUpdate(
			db,
			`UPDATE withdrawals SET status = 'SENT', updated_at = ?
			 WHERE id = ? AND status IN ('PROCESSING', 'REQUESTED')`,
			now,
			id
		);
		if (!ok) return { ok: false, error: 'State changed.' };

		await run(
			db,
			`UPDATE accounts SET held = held - ?, lifetime_withdrawn = lifetime_withdrawn + ? WHERE user_id = ?`,
			row.amount,
			row.net,
			row.user_id
		);
		await recordLedger(db, row.user_id, 'WITHDRAW_SENT', -row.net, id, 'Payout sent');
		await evaluateBonuses(db, row.user_id);
		return { ok: true, data: { status: 'SENT' } };
	}

	// reject
	if (row.status === 'SENT' || row.status === 'REJECTED' || row.status === 'CANCELLED') {
		return { ok: false, error: 'That payout is already final.' };
	}
	const ok = await guardedUpdate(
		db,
		`UPDATE withdrawals SET status = 'REJECTED', updated_at = ?
		 WHERE id = ? AND status IN ('REQUESTED', 'PROCESSING')`,
		now,
		id
	);
	if (!ok) return { ok: false, error: 'State changed.' };

	await run(db, 'UPDATE accounts SET available = available + ?, held = held - ? WHERE user_id = ?', row.amount, row.amount, row.user_id);
	await recordLedger(db, row.user_id, 'WITHDRAW_RELEASE', row.amount, id, 'Payout rejected — funds returned');
	return { ok: true, data: { status: 'REJECTED' } };
}

/**
 * Unlocks bonus stages that have been earned.
 * Stage 2: purchase of Grower or above → cash; a Sprout purchase → spend-only credit.
 * Stage 3: first payout marked SENT. Stage 4: seven distinct active days.
 */
export async function evaluateBonuses(db: DB, userId: string): Promise<void> {
	const rows = await all<{ stage: number; status: string }>(
		db,
		'SELECT stage, status FROM bonuses WHERE user_id = ?',
		userId
	);
	const locked = new Set(rows.filter((r) => r.status === 'LOCKED').map((r) => r.stage));
	if (locked.size === 0) return;

	const now = Date.now();

	if (locked.has(2)) {
		const buy = await first<{ tier: string }>(
			db,
			`SELECT tier FROM farms WHERE user_id = ? ORDER BY rowid LIMIT 1`,
			userId
		);
		if (buy) {
			const qualifies = buy.tier === 't2' || buy.tier === 't3' || buy.tier === 't4';
			if (qualifies) {
				await unlockCash(db, userId, 2, BONUS_STAGE_AMOUNT, now);
			} else {
				await unlockCredit(db, userId, 2, BONUS_STAGE_AMOUNT, now);
			}
		}
	}

	if (locked.has(3)) {
		const sent = await first<{ id: string }>(
			db,
			`SELECT id FROM withdrawals WHERE user_id = ? AND status = 'SENT' LIMIT 1`,
			userId
		);
		if (sent) await unlockCash(db, userId, 3, BONUS_STAGE_AMOUNT, now);
	}

	if (locked.has(4)) {
		const user = await first<{ active_days: number }>(db, 'SELECT active_days FROM users WHERE id = ?', userId);
		if ((user?.active_days ?? 0) >= 7) await unlockCash(db, userId, 4, BONUS_STAGE_AMOUNT, now);
	}
}

const BONUS_STAGE_AMOUNT = 25;

async function unlockCash(db: DB, userId: string, stage: number, amount: number, now: number): Promise<void> {
	const ok = await guardedUpdate(
		db,
		`UPDATE bonuses SET status = 'UNLOCKED', kind = 'CASH', unlocked_at = ?
		 WHERE user_id = ? AND stage = ? AND status = 'LOCKED'`,
		now,
		userId,
		stage
	);
	if (!ok) return;
	await run(db, 'UPDATE accounts SET available = available + ? WHERE user_id = ?', amount, userId);
	await recordLedger(db, userId, 'BONUS', amount, `bonus:${stage}`, 'Welcome bonus unlocked');
}

/** Sprout buyers get the same ₱25 as spend-only credit, never as cash. */
async function unlockCredit(db: DB, userId: string, stage: number, amount: number, now: number): Promise<void> {
	const ok = await guardedUpdate(
		db,
		`UPDATE bonuses SET status = 'UNLOCKED', kind = 'CREDIT', unlocked_at = ?
		 WHERE user_id = ? AND stage = ? AND status = 'LOCKED'`,
		now,
		userId,
		stage
	);
	if (!ok) return;
	await run(db, 'UPDATE accounts SET upgrade_credit = upgrade_credit + ? WHERE user_id = ?', amount, userId);
	await recordLedger(db, userId, 'UPGRADE_CREDIT', amount, `bonus:${stage}`, 'Upgrade credit unlocked');
}

export interface SettleSummary {
	day: string;
	settled: number;
	settledTotal: number;
	accruedUserDays: number;
	accruedTotal: number;
	expired: number;
	skipped: boolean;
}

/**
 * The daily tick, safe to replay.
 * 1. Move yesterday's `pending` into `available`.
 * 2. Credit every farm for the days it has actually been alive.
 * A second call on the same day key is a no-op.
 */
export async function runDailyTick(db: DB, force = false): Promise<SettleSummary> {
	const today = dayKey();
	const summary: SettleSummary = {
		day: today,
		settled: 0,
		settledTotal: 0,
		accruedUserDays: 0,
		accruedTotal: 0,
		expired: 0,
		skipped: false
	};

	const already = await first<{ id: string }>(
		db,
		"SELECT id FROM runs WHERE day = ? AND kind = 'TICK' LIMIT 1",
		today
	);
	if (already && !force) {
		summary.skipped = true;
		return summary;
	}

	// Claim the tick before doing work. UNIQUE(day, kind) makes the claim atomic.
	if (!already) {
		try {
			await run(
				db,
				"INSERT INTO runs (id, day, kind, created_at) VALUES (?, ?, 'TICK', ?)",
				newId('run'),
				today,
				Date.now()
			);
		} catch {
			summary.skipped = true;
			return summary;
		}
	}

	// 1. Settlement: everything that accrued before today becomes spendable.
	const settleRows = await all<{ user_id: string; pending: number }>(
		db,
		'SELECT user_id, pending FROM accounts WHERE pending > 0'
	);
	for (const row of settleRows) {
		const moved = await guardedUpdate(
			db,
			'UPDATE accounts SET available = available + pending, pending = 0 WHERE user_id = ? AND pending > 0',
			row.user_id
		);
		if (moved) {
			summary.settled += 1;
			summary.settledTotal += row.pending;
		}
	}

	// 2. Accrual: every live farm pays for each day since it started, once.
	const farms = await all<FarmRow>(db, `SELECT * FROM farms WHERE status = 'ACTIVE'`);
	for (const farm of farms) {
		const elapsed = Math.min(farm.days, Math.max(0, daysBetween(farm.started_day, today)));
		const owed = elapsed - farm.days_credited;
		if (owed <= 0) continue;

		const amount = owed * farm.daily;
		const credited = farm.days_credited + owed >= farm.days;
		if (credited) summary.expired += 1;

		await db.batch([
			db
				.prepare(
					`UPDATE farms SET days_credited = days_credited + ?, status = ? WHERE id = ? AND days_credited = ?`
				)
				.bind(owed, credited ? 'EXPIRED' : 'ACTIVE', farm.id, farm.days_credited),
			db
				.prepare(
					'UPDATE accounts SET pending = pending + ?, lifetime_earned = lifetime_earned + ? WHERE user_id = ?'
				)
				.bind(amount, amount, farm.user_id),
			db
				.prepare(
					`INSERT INTO ledger (id, user_id, kind, amount, ref, note, created_at)
					 VALUES (?, ?, 'ACCRUAL', ?, ?, ?, ?)`
				)
				.bind(newId('led'), farm.user_id, amount, farm.id, `${owed} day(s) accrued`, Date.now())
		]);

		summary.accruedUserDays += 1;
		summary.accruedTotal += amount;
	}

	return summary;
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
		created_at: number;
	}>(
		db,
		`SELECT w.id, w.user_id, u.email, w.amount, w.fee, w.net, w.status, w.destination, w.created_at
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
	createdAt: number;
}

export async function payoutHistory(db: DB, userId: string, limit = 20): Promise<PayoutHistoryRow[]> {
	return all<PayoutHistoryRow>(
		db,
		`SELECT id, amount, net, status, destination, created_at AS createdAt
		 FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
		userId,
		limit
	);
}

export interface LedgerRow {
	kind: string;
	amount: number;
	note: string | null;
	createdAt: number;
}

export async function recentLedger(db: DB, userId: string, limit = 25): Promise<LedgerRow[]> {
	return all<LedgerRow>(
		db,
		`SELECT kind, amount, note, created_at AS createdAt
		 FROM ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
		userId,
		limit
	);
}
