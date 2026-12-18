/**
 * Admin list queries. Every list is paged in SQL with LIMIT/OFFSET (10 rows
 * per page) so large account/withdrawal tables never hydrate the whole table
 * into a Worker request.
 */

import type { DB } from './db';
import { all, first } from './db';
import { WITHDRAW } from '#lib/config';

export const ADMIN_PAGE_SIZE = 10;

export interface PageResult<T> {
	rows: T[];
	total: number;
	page: number;
	pageSize: number;
	pages: number;
}

export function parsePage(url: URL): number {
	const raw = Number(url.searchParams.get('page') ?? '1');
	if (!Number.isFinite(raw)) return 1;
	return Math.max(1, Math.floor(raw));
}

function pageCount(total: number, pageSize: number): number {
	return Math.max(1, Math.ceil(total / pageSize));
}

export interface AdminQueueRow {
	id: string;
	kind: 'user' | 'affiliate';
	userId: string;
	email: string;
	amount: number;
	fee: number;
	net: number;
	status: string;
	destination: string;
	bankCode: string;
	payoutName: string | null;
	providerOrderNo: string | null;
	payoutError: string | null;
	source: 'earned' | 'credit';
	createdAt: number;
	review: boolean;
}

export interface AdminQueueTotals {
	count: number;
	gross: number;
	net: number;
	review: number;
}

export async function adminQueueStats(db: DB): Promise<AdminQueueTotals> {
	const row = await first<{ count: number; gross: number | null; net: number | null; review: number }>(
		db,
		`SELECT COUNT(*) AS count,
		        COALESCE(SUM(amount), 0) AS gross,
		        COALESCE(SUM(net), 0) AS net,
		        COALESCE(SUM(CASE WHEN amount > ? THEN 1 ELSE 0 END), 0) AS review
		 FROM (
		   SELECT amount, net FROM withdrawals WHERE status IN ('REQUESTED', 'PROCESSING')
		   UNION ALL
		   SELECT amount, net FROM affiliate_withdrawals WHERE status IN ('REQUESTED', 'PROCESSING')
		 )`,
		WITHDRAW.manualReviewAbove
	);
	return {
		count: row?.count ?? 0,
		gross: row?.gross ?? 0,
		net: row?.net ?? 0,
		review: row?.review ?? 0
	};
}

export async function adminQueuePage(db: DB, page: number): Promise<PageResult<AdminQueueRow>> {
	const totalRow = await first<{ n: number }>(
		db,
		`SELECT (SELECT COUNT(*) FROM withdrawals WHERE status IN ('REQUESTED', 'PROCESSING'))
		      + (SELECT COUNT(*) FROM affiliate_withdrawals WHERE status IN ('REQUESTED', 'PROCESSING')) AS n`
	);
	const total = totalRow?.n ?? 0;
	const pages = pageCount(total, ADMIN_PAGE_SIZE);
	const safePage = Math.min(Math.max(1, page), pages);
	const offset = (safePage - 1) * ADMIN_PAGE_SIZE;

	const rows = await all<{
		kind: 'user' | 'affiliate';
		id: string;
		user_id: string;
		email: string;
		amount: number;
		fee: number;
		net: number;
		status: string;
		destination: string;
		bank_code: string | null;
		payout_name: string | null;
		provider_order_no: string | null;
		payout_error: string | null;
		source: string;
		created_at: number;
	}>(
		db,
		`SELECT * FROM (
		   SELECT 'user' AS kind, w.id, w.user_id, u.email, w.amount, w.fee, w.net, w.status,
		          w.destination, w.bank_code, COALESCE(w.payout_name, u.payout_name) AS payout_name,
		          w.provider_order_no, w.payout_error, w.source, w.created_at
		   FROM withdrawals w JOIN users u ON u.id = w.user_id
		   WHERE w.status IN ('REQUESTED', 'PROCESSING')
		   UNION ALL
		   SELECT 'affiliate' AS kind, w.id, w.affiliate_id, a.username, w.amount, w.fee, w.net, w.status,
		          w.destination, w.bank_code, w.payout_name,
		          w.provider_order_no, w.payout_error, 'earned' AS source, w.created_at
		   FROM affiliate_withdrawals w JOIN affiliates a ON a.id = w.affiliate_id
		   WHERE w.status IN ('REQUESTED', 'PROCESSING')
		 ) q
		 ORDER BY q.amount DESC, q.created_at ASC, q.id ASC
		 LIMIT ? OFFSET ?`,
		ADMIN_PAGE_SIZE,
		offset
	);

	return {
		rows: rows.map((r) => ({
			id: r.id,
			kind: r.kind,
			userId: r.user_id,
			email: r.email,
			amount: r.amount,
			fee: r.fee,
			net: r.net,
			status: r.status,
			destination: r.destination,
			bankCode: r.bank_code ?? 'GCASH',
			payoutName: r.payout_name,
			providerOrderNo: r.provider_order_no,
			payoutError: r.payout_error,
			source: r.source === 'credit' ? 'credit' : 'earned',
			createdAt: r.created_at,
			review: r.amount > WITHDRAW.manualReviewAbove
		})),
		total,
		page: safePage,
		pageSize: ADMIN_PAGE_SIZE,
		pages
	};
}

export const WITHDRAWAL_STATUS_FILTERS = ['ALL', 'REQUESTED', 'PROCESSING', 'SENT', 'REJECTED', 'CANCELLED'] as const;
export type WithdrawalStatusFilter = (typeof WITHDRAWAL_STATUS_FILTERS)[number];

export function normaliseStatusFilter(value: string | null): WithdrawalStatusFilter {
	const upper = (value ?? '').toUpperCase();
	return (WITHDRAWAL_STATUS_FILTERS as readonly string[]).includes(upper)
		? (upper as WithdrawalStatusFilter)
		: 'ALL';
}

export interface AdminWithdrawalRow {
	id: string;
	kind: 'user' | 'affiliate';
	userId: string;
	email: string;
	amount: number;
	fee: number;
	net: number;
	status: string;
	destination: string;
	bankCode: string;
	payoutName: string | null;
	providerOrderNo: string | null;
	payoutError: string | null;
	source: 'earned' | 'credit';
	createdAt: number;
	updatedAt: number;
	review: boolean;
}

/** Every withdrawal request, oldest first (first-come, first-served). */
export async function adminWithdrawalsPage(
	db: DB,
	page: number,
	status: WithdrawalStatusFilter = 'ALL'
): Promise<PageResult<AdminWithdrawalRow>> {
	const filtered = status !== 'ALL';
	const normalWhere = filtered ? 'WHERE w.status = ?' : '';
	const affiliateWhere = filtered ? 'WHERE w.status = ?' : '';
	const countParams = filtered ? [status, status] : [];

	const totalRow = await first<{ n: number }>(
		db,
		`SELECT (SELECT COUNT(*) FROM withdrawals w ${normalWhere})
		      + (SELECT COUNT(*) FROM affiliate_withdrawals w ${affiliateWhere}) AS n`,
		...countParams
	);
	const total = totalRow?.n ?? 0;
	const pages = pageCount(total, ADMIN_PAGE_SIZE);
	const safePage = Math.min(Math.max(1, page), pages);
	const offset = (safePage - 1) * ADMIN_PAGE_SIZE;

	const rows = await all<{
		kind: 'user' | 'affiliate';
		id: string;
		user_id: string;
		email: string;
		amount: number;
		fee: number;
		net: number;
		status: string;
		destination: string;
		bank_code: string | null;
		payout_name: string | null;
		provider_order_no: string | null;
		payout_error: string | null;
		source: string;
		created_at: number;
		updated_at: number;
	}>(
		db,
		`SELECT * FROM (
		   SELECT 'user' AS kind, w.id, w.user_id, u.email, w.amount, w.fee, w.net, w.status,
		          w.destination, w.bank_code, COALESCE(w.payout_name, u.payout_name) AS payout_name,
		          w.provider_order_no, w.payout_error, w.source, w.created_at, w.updated_at
		   FROM withdrawals w JOIN users u ON u.id = w.user_id
		   ${normalWhere}
		   UNION ALL
		   SELECT 'affiliate' AS kind, w.id, w.affiliate_id, a.username, w.amount, w.fee, w.net, w.status,
		          w.destination, w.bank_code, w.payout_name,
		          w.provider_order_no, w.payout_error, 'earned' AS source, w.created_at, w.updated_at
		   FROM affiliate_withdrawals w JOIN affiliates a ON a.id = w.affiliate_id
		   ${affiliateWhere}
		 ) q
		 ORDER BY q.created_at ASC, q.id ASC
		 LIMIT ? OFFSET ?`,
		...countParams,
		ADMIN_PAGE_SIZE,
		offset
	);

	return {
		rows: rows.map((r) => ({
			id: r.id,
			kind: r.kind,
			userId: r.user_id,
			email: r.email,
			amount: r.amount,
			fee: r.fee,
			net: r.net,
			status: r.status,
			destination: r.destination,
			bankCode: r.bank_code ?? 'GCASH',
			payoutName: r.payout_name,
			providerOrderNo: r.provider_order_no,
			payoutError: r.payout_error,
			source: r.source === 'credit' ? 'credit' : 'earned',
			createdAt: r.created_at,
			updatedAt: r.updated_at,
			review: r.amount > WITHDRAW.manualReviewAbove
		})),
		total,
		page: safePage,
		pageSize: ADMIN_PAGE_SIZE,
		pages
	};
}

export interface AdminUserRow {
	id: string;
	email: string;
	isAdmin: boolean;
	createdAt: number;
	available: number;
	earned: number;
	held: number;
	upgradeCredit: number;
	lifetimeDeposited: number;
	lifetimeEarned: number;
	lifetimeWithdrawn: number;
	activeFarms: number;
}

export async function adminUsersPage(db: DB, page: number): Promise<PageResult<AdminUserRow>> {
	const totalRow = await first<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM users');
	const total = totalRow?.n ?? 0;
	const pages = pageCount(total, ADMIN_PAGE_SIZE);
	const safePage = Math.min(Math.max(1, page), pages);
	const offset = (safePage - 1) * ADMIN_PAGE_SIZE;

	const rows = await all<{
		id: string;
		email: string;
		is_admin: number;
		created_at: number;
		available: number | null;
		earned: number | null;
		held: number | null;
		upgrade_credit: number | null;
		lifetime_deposited: number | null;
		lifetime_earned: number | null;
		lifetime_withdrawn: number | null;
		active_farms: number;
	}>(
		db,
		`SELECT u.id, u.email, u.is_admin, u.created_at,
		        a.available, a.earned, a.held, a.upgrade_credit,
		        a.lifetime_deposited, a.lifetime_earned, a.lifetime_withdrawn,
		        (SELECT COUNT(*) FROM farms f WHERE f.user_id = u.id AND f.status = 'ACTIVE') AS active_farms
		 FROM users u
		 LEFT JOIN accounts a ON a.user_id = u.id
		 ORDER BY u.created_at DESC, u.id ASC
		 LIMIT ? OFFSET ?`,
		ADMIN_PAGE_SIZE,
		offset
	);

	return {
		rows: rows.map((r) => ({
			id: r.id,
			email: r.email,
			isAdmin: r.is_admin === 1,
			createdAt: r.created_at,
			available: r.available ?? 0,
			earned: r.earned ?? 0,
			held: r.held ?? 0,
			upgradeCredit: r.upgrade_credit ?? 0,
			lifetimeDeposited: r.lifetime_deposited ?? 0,
			lifetimeEarned: r.lifetime_earned ?? 0,
			lifetimeWithdrawn: r.lifetime_withdrawn ?? 0,
			activeFarms: r.active_farms
		})),
		total,
		page: safePage,
		pageSize: ADMIN_PAGE_SIZE,
		pages
	};
}

export interface AdminPaymentOrderRow {
	id: string;
	userId: string;
	email: string;
	purpose: string;
	tier: string | null;
	amount: number;
	status: string;
	providerOrderNo: string | null;
	tradeNo: string | null;
	channel: string;
	merchantFeeCents: number | null;
	netCents: number | null;
	error: string | null;
	createdAt: number;
	expiresAt: number;
	paidAt: number | null;
	fulfilledAt: number | null;
}

export async function adminPaymentsPage(
	db: DB,
	page: number
): Promise<PageResult<AdminPaymentOrderRow>> {
	const totalRow = await first<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM payment_orders');
	const total = totalRow?.n ?? 0;
	const pages = pageCount(total, ADMIN_PAGE_SIZE);
	const safePage = Math.min(Math.max(1, page), pages);
	const offset = (safePage - 1) * ADMIN_PAGE_SIZE;

	const rows = await all<{
		id: string;
		user_id: string;
		email: string;
		purpose: string;
		tier: string | null;
		amount: number;
		status: string;
		provider_order_no: string | null;
		trade_no: string | null;
		channel: string;
		merchant_fee_cents: number | null;
		net_cents: number | null;
		error: string | null;
		created_at: number;
		expires_at: number;
		paid_at: number | null;
		fulfilled_at: number | null;
	}>(
		db,
		`SELECT p.id, p.user_id, u.email, p.purpose, p.tier, p.amount, p.status,
		        p.provider_order_no, p.trade_no, p.channel, p.merchant_fee_cents,
		        p.net_cents, p.error, p.created_at, p.expires_at, p.paid_at, p.fulfilled_at
		 FROM payment_orders p JOIN users u ON u.id = p.user_id
		 ORDER BY p.created_at DESC, p.id DESC
		 LIMIT ? OFFSET ?`,
		ADMIN_PAGE_SIZE,
		offset
	);

	return {
		rows: rows.map((r) => ({
			id: r.id,
			userId: r.user_id,
			email: r.email,
			purpose: r.purpose,
			tier: r.tier,
			amount: r.amount,
			status: r.status,
			providerOrderNo: r.provider_order_no,
			tradeNo: r.trade_no,
			channel: r.channel,
			merchantFeeCents: r.merchant_fee_cents,
			netCents: r.net_cents,
			error: r.error,
			createdAt: r.created_at,
			expiresAt: r.expires_at,
			paidAt: r.paid_at,
			fulfilledAt: r.fulfilled_at
		})),
		total,
		page: safePage,
		pageSize: ADMIN_PAGE_SIZE,
		pages
	};
}

export interface AdminWebhookEventRow {
	id: string;
	providerOrderNo: string | null;
	event: string | null;
	signature: string | null;
	verified: boolean;
	headers: string | null;
	payload: string;
	receivedAt: number;
}

export async function adminWebhookEventsPage(
	db: DB,
	page: number
): Promise<PageResult<AdminWebhookEventRow>> {
	const totalRow = await first<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM payment_events');
	const total = totalRow?.n ?? 0;
	const pages = pageCount(total, ADMIN_PAGE_SIZE);
	const safePage = Math.min(Math.max(1, page), pages);
	const offset = (safePage - 1) * ADMIN_PAGE_SIZE;

	const rows = await all<{
		id: string;
		provider_order_no: string | null;
		event: string | null;
		signature: string | null;
		verified: number;
		headers: string | null;
		payload: string;
		received_at: number;
	}>(
		db,
		`SELECT id, provider_order_no, event, signature, verified, headers, payload, received_at
		 FROM payment_events
		 ORDER BY received_at DESC, id DESC
		 LIMIT ? OFFSET ?`,
		ADMIN_PAGE_SIZE,
		offset
	);

	return {
		rows: rows.map((r) => ({
			id: r.id,
			providerOrderNo: r.provider_order_no,
			event: r.event,
			signature: r.signature,
			verified: r.verified === 1,
			headers: r.headers,
			payload: r.payload,
			receivedAt: r.received_at
		})),
		total,
		page: safePage,
		pageSize: ADMIN_PAGE_SIZE,
		pages
	};
}
