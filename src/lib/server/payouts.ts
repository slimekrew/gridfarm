/**
 * GKAS Pay-Out execution and reconciliation for both normal-user and affiliate
 * withdrawals. Kept separate from `payments.ts` so `engine.ts` and
 * `affiliates.ts` can auto-send on approval without an import cycle.
 *
 * Both flows use the same claim protocol: `sending_at` marks a relay call in
 * flight, `provider_order_no` stores the accepted gateway order, and any
 * cancel/reject/manual-send path refuses while either is set so a hold can
 * never be released while the gateway may still pay out.
 */

import type { DB } from './db';
import { first, guardedUpdate, recordLedger, run } from './db';
import { bankByCode } from '#lib/banks';
import { createPayOut, getOrder, gkasErrorMessage, gkasWebhookUrl } from './gkas';

/** Sends an approved normal-user withdrawal through GKAS Pay-Out. */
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

/** Applies an authoritative GKAS /order response to a normal withdrawal row. */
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
	if (!row) {
		// Not a normal withdrawal — try the affiliate table before giving up.
		await reconcileAffiliatePayoutByProviderOrderNo(db, providerOrderNo);
		return;
	}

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

/** Sends an approved affiliate withdrawal through GKAS Pay-Out. */
export async function sendAffiliateWithdrawalViaGkas(
	db: DB,
	withdrawalId: string
): Promise<{ ok: true; providerOrderNo: string; status: string } | { ok: false; error: string }> {
	const row = await first<{
		id: string;
		affiliate_id: string;
		amount: number;
		net: number;
		status: string;
		destination: string;
		provider_order_no: string | null;
		payout_name: string | null;
		bank_code: string | null;
	}>(
		db,
		`SELECT id, affiliate_id, amount, net, status, destination, provider_order_no,
		        payout_name, bank_code
		 FROM affiliate_withdrawals WHERE id = ?`,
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
		return { ok: false, error: `The affiliate has no ${bank.label} account name on file.` };
	}
	if (!row.destination) {
		return { ok: false, error: `The affiliate has no ${bank.label} account number on file.` };
	}
	if (row.net < 100) {
		return {
			ok: false,
			error: `Net payout ₱${row.net} is below GKAS's ₱100 minimum — mark it sent manually instead.`
		};
	}

	const now = Date.now();
	const claimed = await guardedUpdate(
		db,
		`UPDATE affiliate_withdrawals SET sending_at = ?, updated_at = ?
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
			'SELECT status, provider_order_no, sending_at FROM affiliate_withdrawals WHERE id = ?',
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
			`UPDATE affiliate_withdrawals SET sending_at = NULL, payout_error = ?, updated_at = ?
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
		idempotencyKey: `awd-${row.id}`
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
		`UPDATE affiliate_withdrawals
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
		return {
			ok: false,
			error: `GKAS accepted payout ${providerOrderNo} but the payout row changed state; reconcile it manually.`
		};
	}
	return { ok: true, providerOrderNo, status: 'PROCESSING' };
}

/** Applies an authoritative GKAS /order response to an affiliate withdrawal row. */
export async function reconcileAffiliatePayoutByProviderOrderNo(
	db: DB,
	providerOrderNo: string
): Promise<void> {
	const row = await first<{
		id: string;
		affiliate_id: string;
		amount: number;
		net: number;
		status: string;
		provider_order_no: string | null;
		bank_code: string | null;
	}>(
		db,
		`SELECT id, affiliate_id, amount, net, status, provider_order_no, bank_code
		 FROM affiliate_withdrawals WHERE provider_order_no = ?`,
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
			`UPDATE affiliate_withdrawals SET status = 'SENT', payout_error = NULL, updated_at = ?
			 WHERE id = ? AND status IN ('REQUESTED', 'PROCESSING')`,
			now,
			row.id
		);
		if (!marked) return;
		await run(
			db,
			`UPDATE affiliate_accounts
			 SET held = held - ?, lifetime_withdrawn = lifetime_withdrawn + ?
			 WHERE affiliate_id = ?`,
			row.amount,
			row.net,
			row.affiliate_id
		);
		return;
	}

	if (status === 'failed' || status === 'cancelled') {
		const released = await guardedUpdate(
			db,
			`UPDATE affiliate_withdrawals SET status = 'REJECTED', payout_error = ?, updated_at = ?
			 WHERE id = ? AND status = 'PROCESSING'`,
			`GKAS payout ${status}`,
			now,
			row.id
		);
		if (!released) return;
		await run(
			db,
			`UPDATE affiliate_accounts SET earned = earned + ?, held = held - ? WHERE affiliate_id = ?`,
			row.amount,
			row.amount,
			row.affiliate_id
		);
	}
}
