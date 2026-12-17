/**
 * GKAS payment orchestration: farm checkout (Pay-In), admin payout (Pay-Out),
 * webhook verification + raw logging, expiry, and fulfilment.
 *
 * Money is whole pesos. Gateway fee fields are centavos (e.g. 250 = ₱2.50).
 */

import type { DB } from './db';
import { all, first, guardedUpdate, newId, recordLedger, run } from './db';
import { TIER_BY_ID, type TierId } from '#lib/config';
import { bankByCode } from '#lib/banks';
import { grantFarmPaid } from './engine';
import {
	createPayIn,
	createPayOut,
	getOrder,
	gkasErrorMessage,
	gkasWebhookUrl,
	verifyGkasSignature,
	type GkasOrder
} from './gkas';

/** Local checkout lifetime. GKAS pay-in orders auto-expire around the same window. */
export const ORDER_TTL_MS = 15 * 60 * 1000;

export interface PaymentOrderRow {
	id: string;
	user_id: string;
	purpose: string;
	tier: string | null;
	amount: number;
	status: string;
	provider_order_no: string | null;
	trade_no: string | null;
	channel: string;
	payment_url: string | null;
	merchant_fee_cents: number | null;
	net_cents: number | null;
	create_response: string | null;
	last_response: string | null;
	error: string | null;
	created_at: number;
	expires_at: number;
	paid_at: number | null;
	fulfilled_at: number | null;
	last_checked_at: number | null;
	updated_at: number;
}

export interface PaymentOrderView {
	id: string;
	tier: TierId | null;
	amount: number;
	status: string;
	paymentUrl: string | null;
	providerOrderNo: string | null;
	createdAt: number;
	expiresAt: number;
}

function toView(row: PaymentOrderRow): PaymentOrderView {
	return {
		id: row.id,
		tier: (row.tier as TierId | null) ?? null,
		amount: row.amount,
		status: row.status,
		paymentUrl: row.payment_url,
		providerOrderNo: row.provider_order_no,
		createdAt: row.created_at,
		expiresAt: row.expires_at
	};
}

/** Marks local PENDING orders past their expiry as EXPIRED. */
export async function expireStaleOrders(db: DB, userId?: string): Promise<number> {
	const now = Date.now();
	if (userId) {
		const res = await run(
			db,
			`UPDATE payment_orders SET status = 'EXPIRED', updated_at = ?
			 WHERE user_id = ? AND status = 'PENDING' AND expires_at <= ?`,
			now,
			userId,
			now
		);
		return res.meta?.changes ?? 0;
	}
	const res = await run(
		db,
		`UPDATE payment_orders SET status = 'EXPIRED', updated_at = ?
		 WHERE status = 'PENDING' AND expires_at <= ?`,
		now,
		now
	);
	return res.meta?.changes ?? 0;
}

export async function getOrderRow(db: DB, id: string): Promise<PaymentOrderRow | null> {
	return first<PaymentOrderRow>(db, 'SELECT * FROM payment_orders WHERE id = ?', id);
}

/** Live pending orders shown on the farm page with a resume-payment link. */
export async function listVisibleOrders(db: DB, userId: string): Promise<PaymentOrderView[]> {
	const rows = await all<PaymentOrderRow>(
		db,
		`SELECT * FROM payment_orders
		 WHERE user_id = ? AND purpose = 'farm' AND status = 'PENDING' AND expires_at > ?
		 ORDER BY created_at DESC LIMIT 8`,
		userId,
		Date.now()
	);
	return rows.map(toView);
}

export type CreateOrderResult =
	| { ok: true; order: PaymentOrderView; reused: boolean }
	| { ok: false; error: string };

export const PENDING_PAYMENT_ERROR =
	'You already have a pending payment. Complete it in Pending GCash payments or wait 15 minutes for it to expire.';

/**
 * Creates a GKAS Pay-In order for one farm tier.
 * Only one unexpired PENDING farm order is allowed per account across all
 * tiers; a second attempt is refused with PENDING_PAYMENT_ERROR until the
 * first one is paid, cancelled, failed, or expires. The guard is enforced
 * inside the INSERT so two concurrent requests cannot both create an order.
 */
export async function createFarmOrder(db: DB, userId: string, tierId: string): Promise<CreateOrderResult> {
	const tier = TIER_BY_ID[tierId as TierId];
	if (!tier) return { ok: false, error: 'Unknown tier.' };

	await expireStaleOrders(db, userId);

	const used = await first<{ n: number }>(
		db,
		`SELECT COUNT(*) AS n FROM farms WHERE user_id = ? AND status = 'ACTIVE' AND tier = ?`,
		userId,
		tier.id
	);
	if ((used?.n ?? 0) >= tier.slots) {
		return { ok: false, error: `All ${tier.slots} ${tier.name} slots are full.` };
	}

	const now = Date.now();
	const pending = await first<{ id: string }>(
		db,
		`SELECT id FROM payment_orders
		 WHERE user_id = ? AND purpose = 'farm' AND status = 'PENDING' AND expires_at > ?
		 ORDER BY created_at DESC LIMIT 1`,
		userId,
		now
	);
	if (pending) {
		return { ok: false, error: PENDING_PAYMENT_ERROR };
	}

	const orderId = newId('pay');
	const expiresAt = now + ORDER_TTL_MS;

	const inserted = await guardedUpdate(
		db,
		`INSERT INTO payment_orders (id, user_id, purpose, tier, amount, status, channel, created_at, expires_at, updated_at)
		 SELECT ?, ?, 'farm', ?, ?, 'PENDING', 'GCASH', ?, ?, ?
		 WHERE NOT EXISTS (
			SELECT 1 FROM payment_orders
			WHERE user_id = ? AND purpose = 'farm' AND status = 'PENDING' AND expires_at > ?
		 )`,
		orderId,
		userId,
		tier.id,
		tier.price,
		now,
		expiresAt,
		now,
		userId,
		now
	);
	if (!inserted) {
		return { ok: false, error: PENDING_PAYMENT_ERROR };
	}

	const created = await createPayIn({
		amount: tier.price,
		channel: 'GCASH',
		notifyUrl: gkasWebhookUrl(),
		idempotencyKey: orderId
	});

	if (!created.ok) {
		const message = gkasErrorMessage(created.code, created.message);
		await run(
			db,
			`UPDATE payment_orders SET status = 'FAILED', error = ?, updated_at = ? WHERE id = ?`,
			`${created.code}: ${created.message}`,
			Date.now(),
			orderId
		);
		return { ok: false, error: message };
	}

	const data = created.data;
	const providerOrderNo = typeof data.orderNo === 'string' ? data.orderNo : '';
	const paymentUrl = typeof data.paymentUrl === 'string' ? data.paymentUrl : '';
	if (!providerOrderNo || !paymentUrl) {
		await run(
			db,
			`UPDATE payment_orders SET status = 'FAILED', error = ?, updated_at = ? WHERE id = ?`,
			'Gateway response missing orderNo or paymentUrl',
			Date.now(),
			orderId
		);
		return { ok: false, error: 'Payment gateway returned an incomplete checkout. Try again.' };
	}

	const feeCents =
		typeof data.merchantFee === 'number' && Number.isFinite(data.merchantFee)
			? Math.round(data.merchantFee * 100)
			: null;
	const netCents =
		typeof data.netAmount === 'number' && Number.isFinite(data.netAmount)
			? Math.round(data.netAmount * 100)
			: null;

	const updatedAt = Date.now();
	await run(
		db,
		`UPDATE payment_orders
		 SET provider_order_no = ?, trade_no = ?, payment_url = ?,
		     merchant_fee_cents = ?, net_cents = ?, create_response = ?, updated_at = ?
		 WHERE id = ?`,
		providerOrderNo,
		typeof data.tradeNo === 'string' ? data.tradeNo : null,
		paymentUrl,
		feeCents,
		netCents,
		JSON.stringify(created),
		updatedAt,
		orderId
	);

	const row = await getOrderRow(db, orderId);
	if (!row) return { ok: false, error: 'Could not save the checkout order. Try again.' };
	return { ok: true, order: toView(row), reused: false };
}

/**
 * Credits the purchase to `earned` if the slot filled before payment landed.
 * The ledger insert doubles as the idempotency claim so concurrent settlement
 * paths (webhook, return-check, cron) can never credit one order twice.
 */
async function creditFarmPayment(db: DB, order: PaymentOrderRow): Promise<void> {
	const now = Date.now();
	const claimed = await guardedUpdate(
		db,
		`INSERT INTO ledger (id, user_id, kind, amount, ref, note, created_at)
		 SELECT ?, ?, 'FARM_CREDIT', ?, ?, 'Farm slot filled — payment credited to balance', ?
		 WHERE NOT EXISTS (
			SELECT 1 FROM ledger WHERE user_id = ? AND kind = 'FARM_CREDIT' AND ref = ?
		 )`,
		newId('led'),
		order.user_id,
		order.amount,
		order.id,
		now,
		order.user_id,
		order.id
	);
	if (!claimed) return;
	await guardedUpdate(
		db,
		'UPDATE accounts SET earned = earned + ?, lifetime_earned = lifetime_earned + ? WHERE user_id = ?',
		order.amount,
		order.amount,
		order.user_id
	);
}

async function fulfillPaidOrder(db: DB, order: PaymentOrderRow): Promise<void> {
	if (order.status === 'FULFILLED') return;
	const tier = order.tier ? TIER_BY_ID[order.tier as TierId] : undefined;
	if (order.purpose === 'farm' && tier) {
		const result = await grantFarmPaid(db, order.user_id, tier.id, order.id, order.provider_order_no);
		if (!result.granted) {
			await creditFarmPayment(db, order);
		}
	} else {
		await creditFarmPayment(db, order);
	}
	const now = Date.now();
	await run(
		db,
		`UPDATE payment_orders SET status = 'FULFILLED', fulfilled_at = ?, updated_at = ?
		 WHERE id = ? AND status = 'PAID'`,
		now,
		now,
		order.id
	);
}

export interface SettleResult {
	settled: boolean;
	status: string;
	tier: TierId | null;
}

/** Applies an authoritative GKAS /order response to a local payment order. */
export async function settlePayInFromGateway(
	db: DB,
	order: PaymentOrderRow,
	gateway: GkasOrder
): Promise<SettleResult> {
	const now = Date.now();
	const remoteStatus = String(gateway.status ?? '').toLowerCase();
	const lastResponse = JSON.stringify(gateway);

	if (remoteStatus === 'success') {
		const gross = Number(gateway.grossAmount);
		// A mismatch is never terminal: keep the order claimable so a corrected
		// gateway response (or manual settlement) can still fulfil a paid order.
		if (!Number.isFinite(gross) || Math.round(gross) !== order.amount) {
			await run(
				db,
				`UPDATE payment_orders SET error = ?, last_response = ?, updated_at = ?
				 WHERE id = ? AND status IN ('PENDING', 'EXPIRED')`,
				`Amount mismatch: gateway ${gateway.grossAmount} vs order ${order.amount}`,
				lastResponse,
				now,
				order.id
			);
			return { settled: false, status: order.status, tier: (order.tier as TierId | null) ?? null };
		}

		const feeCents =
			typeof gateway.merchantFee === 'number' && Number.isFinite(gateway.merchantFee)
				? Math.round(gateway.merchantFee * 100)
				: null;
		const netCents =
			typeof gateway.netAmount === 'number' && Number.isFinite(gateway.netAmount)
				? Math.round(gateway.netAmount * 100)
				: null;

		const claimed = await guardedUpdate(
			db,
			`UPDATE payment_orders
			 SET status = 'PAID', paid_at = ?, updated_at = ?, trade_no = COALESCE(?, trade_no),
			     merchant_fee_cents = COALESCE(?, merchant_fee_cents),
			     net_cents = COALESCE(?, net_cents), last_response = ?, error = NULL
			 WHERE id = ? AND status IN ('PENDING', 'EXPIRED')`,
			now,
			now,
			typeof gateway.tradeNo === 'string' ? gateway.tradeNo : null,
			feeCents,
			netCents,
			lastResponse,
			order.id
		);

		const fresh = await getOrderRow(db, order.id);
		if (!fresh) return { settled: false, status: 'FAILED', tier: null };

		if (claimed || fresh.status === 'PAID') {
			if (fresh.status === 'PAID') {
				await fulfillPaidOrder(db, fresh);
				const finalRow = await getOrderRow(db, order.id);
				return {
					settled: true,
					status: finalRow?.status ?? 'FULFILLED',
					tier: (fresh.tier as TierId | null) ?? null
				};
			}
		}
		return { settled: false, status: fresh.status, tier: (fresh.tier as TierId | null) ?? null };
	}

	if (remoteStatus === 'failed' || remoteStatus === 'cancelled') {
		const nextStatus = remoteStatus === 'failed' ? 'FAILED' : 'CANCELLED';
		await run(
			db,
			`UPDATE payment_orders SET status = ?, error = ?, last_response = ?, updated_at = ?
			 WHERE id = ? AND status IN ('PENDING', 'EXPIRED')`,
			nextStatus,
			`Gateway status: ${remoteStatus}`,
			lastResponse,
			now,
			order.id
		);
		const fresh = await getOrderRow(db, order.id);
		return { settled: false, status: fresh?.status ?? nextStatus, tier: (order.tier as TierId | null) ?? null };
	}

	// Still pending at the gateway.
	await run(
		db,
		`UPDATE payment_orders SET last_response = ?, updated_at = ? WHERE id = ? AND status = 'PENDING'`,
		lastResponse,
		now,
		order.id
	);
	return { settled: false, status: order.status, tier: (order.tier as TierId | null) ?? null };
}

/** Fetches /order and settles one local order. */
export async function reconcilePayInByOrder(
	db: DB,
	order: PaymentOrderRow
): Promise<{ checked: boolean; settled: boolean; status: string; tier: TierId | null }> {
	if (!order.provider_order_no) {
		return { checked: false, settled: false, status: order.status, tier: (order.tier as TierId | null) ?? null };
	}
	const remote = await getOrder(order.provider_order_no);
	if (!remote.ok) {
		return { checked: false, settled: false, status: order.status, tier: (order.tier as TierId | null) ?? null };
	}
	const result = await settlePayInFromGateway(db, order, remote.data);
	return { checked: true, ...result };
}

export async function reconcilePayInByProviderOrderNo(db: DB, providerOrderNo: string): Promise<void> {
	const order = await first<PaymentOrderRow>(
		db,
		'SELECT * FROM payment_orders WHERE provider_order_no = ?',
		providerOrderNo
	);
	if (!order) return;
	await reconcilePayInByOrder(db, order);
}

export interface ReconcileOptions {
	/** Skip the throttle (manual "check payment" button). */
	force?: boolean;
	/** Minimum gap between gateway checks for one order. Default 0. */
	minIntervalMs?: number;
	/** Maximum orders checked in this pass. Clamped to 1..12. Default 6. */
	limit?: number;
}

export interface ReconcileResult {
	boughtTiers: TierId[];
	settled: Array<{ orderId: string; tier: TierId }>;
	checked: number;
}

/** Orders that may still settle at GKAS: pending, transient PAID, or expired < 2h ago. */
const RECENT_EXPIRED_MS = 2 * 60 * 60 * 1000;

/** Reconciles a user's recent farm orders against GKAS GET /order. */
export async function reconcileUserOrders(
	db: DB,
	userId: string,
	options: ReconcileOptions = {}
): Promise<ReconcileResult> {
	await expireStaleOrders(db, userId);
	const now = Date.now();
	const limit = Math.max(1, Math.min(options.limit ?? 6, 12));
	const minIntervalMs = options.minIntervalMs ?? 0;
	const rows = await all<PaymentOrderRow>(
		db,
		`SELECT * FROM payment_orders
		 WHERE user_id = ? AND purpose = 'farm' AND provider_order_no IS NOT NULL
		   AND (status IN ('PENDING', 'PAID')
		        OR (status = 'EXPIRED' AND expires_at > ?))
		 ORDER BY created_at DESC LIMIT 12`,
		userId,
		now - RECENT_EXPIRED_MS
	);
	const candidates = rows
		.filter((row) => options.force || !row.last_checked_at || now - row.last_checked_at >= minIntervalMs)
		.slice(0, limit);

	const bought: TierId[] = [];
	const settled: Array<{ orderId: string; tier: TierId }> = [];
	let checked = 0;
	for (const row of candidates) {
		const before = row.status;
		await run(
			db,
			'UPDATE payment_orders SET last_checked_at = ? WHERE id = ?',
			now,
			row.id
		);
		const res = await reconcilePayInByOrder(db, row);
		if (res.checked) checked += 1;
		if (res.settled && before !== 'FULFILLED' && res.tier) {
			bought.push(res.tier);
			settled.push({ orderId: row.id, tier: res.tier });
		}
	}
	return { boughtTiers: bought, settled, checked };
}

/**
 * Scheduled sweep across users: checks recent unsettled pay-ins so a user who
 * pays and closes the tab still gets the farm without waiting to return.
 */
export async function reconcileStaleOrders(
	db: DB,
	limit = 40
): Promise<{ checked: number; settled: Array<{ orderId: string; tier: TierId; userId: string }> }> {
	const now = Date.now();
	const rows = await all<PaymentOrderRow>(
		db,
		`SELECT * FROM payment_orders
		 WHERE purpose = 'farm' AND provider_order_no IS NOT NULL
		   AND (status IN ('PENDING', 'PAID')
		        OR (status = 'EXPIRED' AND expires_at > ?))
		   AND (last_checked_at IS NULL OR last_checked_at <= ?)
		 ORDER BY created_at DESC LIMIT ?`,
		now - RECENT_EXPIRED_MS,
		now - 30_000,
		Math.max(1, Math.min(limit, 100))
	);
	let checked = 0;
	const settled: Array<{ orderId: string; tier: TierId; userId: string }> = [];
	for (const row of rows) {
		const before = row.status;
		await run(db, 'UPDATE payment_orders SET last_checked_at = ? WHERE id = ?', now, row.id);
		const res = await reconcilePayInByOrder(db, row);
		if (res.checked) checked += 1;
		if (res.settled && before !== 'FULFILLED' && res.tier) {
			settled.push({ orderId: row.id, tier: res.tier, userId: row.user_id });
		}
	}
	return { checked, settled };
}

/** Sends an approved withdrawal through GKAS Pay-Out. */
export async function sendWithdrawalViaGkas(
	db: DB,
	withdrawalId: string
): Promise<{ ok: true; providerOrderNo: string; status: string } | { ok: false; error: string }> {
	const row = await first<{
		id: string;
		user_id: string;
		amount: number;
		net: number;
		status: string;
		destination: string;
		provider_order_no: string | null;
		payout_name: string | null;
		bank_code: string | null;
	}>(
		db,
		`SELECT w.id, w.user_id, w.amount, w.net, w.status, w.destination, w.provider_order_no,
		        COALESCE(w.payout_name, u.payout_name) AS payout_name, w.bank_code
		 FROM withdrawals w JOIN users u ON u.id = w.user_id
		 WHERE w.id = ?`,
		withdrawalId
	);
	if (!row) return { ok: false, error: 'Payout not found.' };
	if (row.status === 'SENT' || row.status === 'REJECTED' || row.status === 'CANCELLED') {
		return { ok: false, error: 'That payout is already final.' };
	}
	if (row.provider_order_no) {
		return { ok: false, error: 'This payout was already submitted to GKAS.' };
	}
	const bank = bankByCode(row.bank_code ?? 'GCASH');
	if (!bank) {
		return { ok: false, error: 'This payout has an unsupported destination bank.' };
	}
	if (!row.payout_name || !row.payout_name.trim()) {
		return { ok: false, error: `The user has no ${bank.label} account name on file.` };
	}
	if (!row.destination) {
		return { ok: false, error: `The user has no ${bank.label} account number on file.` };
	}
	if (row.net < 100) {
		return {
			ok: false,
			error: `Net payout ₱${row.net} is below GKAS's ₱100 minimum — mark it sent manually instead.`
		};
	}

	const now = Date.now();
	// Claim the row BEFORE calling GKAS. `sending_at` marks a relay call in
	// flight; cancel, reject and manual mark-sent all refuse while it is set, so
	// the hold cannot be released while the gateway may still pay out.
	const claimed = await guardedUpdate(
		db,
		`UPDATE withdrawals SET sending_at = ?, updated_at = ?
		 WHERE id = ? AND provider_order_no IS NULL AND sending_at IS NULL
		   AND status IN ('REQUESTED', 'PROCESSING')`,
		now,
		now,
		row.id
	);
	if (!claimed) {
		const current = await first<{
			status: string;
			provider_order_no: string | null;
			sending_at: number | null;
		}>(
			db,
			'SELECT status, provider_order_no, sending_at FROM withdrawals WHERE id = ?',
			row.id
		);
		if (current?.provider_order_no) {
			return { ok: false, error: 'This payout was already submitted to GKAS.' };
		}
		if (current?.sending_at) {
			return { ok: false, error: 'This payout is already being submitted to GKAS.' };
		}
		return { ok: false, error: 'That payout is already final.' };
	}

	const releaseClaim = async (error: string) => {
		await run(
			db,
			`UPDATE withdrawals SET sending_at = NULL, payout_error = ?, updated_at = ?
			 WHERE id = ? AND sending_at = ? AND provider_order_no IS NULL`,
			error,
			Date.now(),
			row.id,
			now
		);
	};

	const result = await createPayOut({
		amount: row.net,
		bankNumber: row.destination,
		realname: row.payout_name.trim(),
		bankCode: bank.code,
		notifyUrl: gkasWebhookUrl(),
		idempotencyKey: `wd-${row.id}`
	});

	if (!result.ok) {
		const message = gkasErrorMessage(result.code, result.message);
		await releaseClaim(`${result.code}: ${message}`);
		return { ok: false, error: message };
	}

	const providerOrderNo = typeof result.data.orderNo === 'string' ? result.data.orderNo : '';
	if (!providerOrderNo) {
		await releaseClaim('Gateway response missing orderNo');
		return { ok: false, error: 'Payout gateway returned an incomplete response. Try again.' };
	}

	const stored = await guardedUpdate(
		db,
		`UPDATE withdrawals
		 SET provider_order_no = ?, sending_at = NULL, payout_error = NULL,
		     status = 'PROCESSING', updated_at = ?
		 WHERE id = ? AND sending_at = ? AND provider_order_no IS NULL
		   AND status IN ('REQUESTED', 'PROCESSING')`,
		providerOrderNo,
		Date.now(),
		row.id,
		now
	);
	if (!stored) {
		// The row moved while the gateway call was in flight. The provider order
		// exists, so surface it rather than silently dropping the reference.
		return {
			ok: false,
			error: `GKAS accepted payout ${providerOrderNo} but the payout row changed state; reconcile it manually.`
		};
	}
	return { ok: true, providerOrderNo, status: 'PROCESSING' };
}

/** Applies an authoritative GKAS /order response to a payout row. */
export async function reconcilePayoutByProviderOrderNo(db: DB, providerOrderNo: string): Promise<void> {
	const row = await first<{
		id: string;
		user_id: string;
		amount: number;
		net: number;
		status: string;
		source: string;
		provider_order_no: string | null;
		bank_code: string | null;
	}>(
		db,
		'SELECT id, user_id, amount, net, status, source, provider_order_no, bank_code FROM withdrawals WHERE provider_order_no = ?',
		providerOrderNo
	);
	if (!row) return;

	const remote = await getOrder(providerOrderNo);
	if (!remote.ok) return;
	const now = Date.now();
	const status = String(remote.data.status ?? '').toLowerCase();

	if (status === 'success') {
		if (row.status === 'SENT') return;
		const marked = await guardedUpdate(
			db,
			`UPDATE withdrawals SET status = 'SENT', payout_error = NULL, updated_at = ?
			 WHERE id = ? AND status IN ('REQUESTED', 'PROCESSING')`,
			now,
			row.id
		);
		if (!marked) return;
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
			row.id,
			`Payout sent via ${bankByCode(row.bank_code ?? 'GCASH')?.label ?? 'GCash'} (net ₱${row.net})`
		);
		return;
	}

	if (status === 'failed' || status === 'cancelled') {
		// Gateway terminally rejected the payout: release the hold so the money
		// returns to the user instead of sitting in PROCESSING forever.
		const released = await guardedUpdate(
			db,
			`UPDATE withdrawals SET status = 'REJECTED', payout_error = ?, updated_at = ?
			 WHERE id = ? AND status = 'PROCESSING'`,
			`GKAS payout ${status}`,
			now,
			row.id
		);
		if (!released) return;
		await run(
			db,
			row.source === 'credit'
				? 'UPDATE accounts SET available = available + ?, held = held - ? WHERE user_id = ?'
				: 'UPDATE accounts SET earned = earned + ?, held = held - ? WHERE user_id = ?',
			row.amount,
			row.amount,
			row.user_id
		);
		await recordLedger(
			db,
			row.user_id,
			'WITHDRAW_RELEASE',
			row.amount,
			row.id,
			`Payout rejected by gateway (${status}) — funds returned`
		);
	}
}

export interface WebhookOutcome {
	status: number;
	body: Record<string, unknown>;
}

function scanStrings(value: unknown, visit: (s: string) => void, depth = 0): void {
	if (depth > 6) return;
	if (typeof value === 'string') {
		visit(value);
		return;
	}
	if (Array.isArray(value)) {
		for (const v of value) scanStrings(v, visit, depth + 1);
		return;
	}
	if (value && typeof value === 'object') {
		for (const v of Object.values(value as Record<string, unknown>)) scanStrings(v, visit, depth + 1);
	}
}

function extractOrderNo(parsed: unknown, rawBody: string): string | null {
	const directKeys = ['orderNo', 'order_no', 'orderNumber', 'order_number', 'reference', 'ref'];
	if (parsed && typeof parsed === 'object') {
		const obj = parsed as Record<string, unknown>;
		for (const key of directKeys) {
			const val = obj[key];
			if (typeof val === 'string' && val.length > 0) return val;
		}
		const data = obj.data;
		if (data && typeof data === 'object') {
			for (const key of directKeys) {
				const val = (data as Record<string, unknown>)[key];
				if (typeof val === 'string' && val.length > 0) return val;
			}
		}
	}
	let found: string | null = null;
	scanStrings(parsed, (s) => {
		if (!found && /^PAY(?:IN|OUT)[A-Za-z0-9_-]+$/i.test(s)) found = s;
	});
	if (found) return found;
	const match = rawBody.match(/PAY(?:IN|OUT)[A-Za-z0-9_-]+/i);
	return match ? match[0] : null;
}

function extractEvent(parsed: unknown, rawBody: string): string | null {
	if (parsed && typeof parsed === 'object') {
		const obj = parsed as Record<string, unknown>;
		for (const key of ['event', 'eventType', 'type', 'status', 'state']) {
			const val = obj[key];
			if (typeof val === 'string' && val.length <= 60) return val;
		}
		const data = obj.data;
		if (data && typeof data === 'object') {
			for (const key of ['event', 'eventType', 'status', 'state']) {
				const val = (data as Record<string, unknown>)[key];
				if (typeof val === 'string' && val.length <= 60) return val;
			}
		}
	}
	const match = rawBody.match(/"(?:event|status|state)"\s*:\s*"([^"]{1,60})"/i);
	return match ? match[1] : null;
}

/**
 * Handles a GKAS webhook POST: verifies the HMAC signature, stores the raw
 * request in `payment_events` (even when the signature is invalid, for
 * inspection), then reconciles the order against GET /order before settling.
 */
export async function handleGkasWebhook(
	db: DB,
	rawBody: string,
	headers: Record<string, string>
): Promise<WebhookOutcome> {
	const signature = headers['x-gkas-signature'] ?? null;
	let verified = false;
	try {
		verified = await verifyGkasSignature(rawBody, signature);
	} catch {
		verified = false;
	}

	let parsed: unknown = null;
	try {
		parsed = JSON.parse(rawBody);
	} catch {
		parsed = null;
	}

	const providerOrderNo = extractOrderNo(parsed, rawBody);
	const event = extractEvent(parsed, rawBody);
	const headerSnapshot = JSON.stringify({
		'content-type': headers['content-type'] ?? null,
		'user-agent': headers['user-agent'] ?? null,
		'x-gkas-signature': signature,
		'cf-connecting-ip': headers['cf-connecting-ip'] ?? null
	});

	if (!verified) {
		// Unverified callers are rejected before anything is written to D1.
		return { status: 401, body: { success: false, code: 'INVALID_SIGNATURE' } };
	}

	await run(
		db,
		`INSERT INTO payment_events (id, provider_order_no, event, signature, verified, headers, payload, received_at)
		 VALUES (?, ?, ?, ?, 1, ?, ?, ?)`,
		newId('pev'),
		providerOrderNo,
		event,
		signature,
		headerSnapshot,
		rawBody.slice(0, 32_768),
		Date.now()
	).catch(() => {});

	if (!providerOrderNo) {
		return { status: 200, body: { ok: true, ignored: true } };
	}

	if (/^PAYOUT/i.test(providerOrderNo)) {
		await reconcilePayoutByProviderOrderNo(db, providerOrderNo);
	} else {
		await reconcilePayInByProviderOrderNo(db, providerOrderNo);
	}

	return { status: 200, body: { ok: true } };
}
