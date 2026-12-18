import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { cancelWithdrawal, payoutHistory, recentLedger, requestWithdrawal, withdrawState } from '#lib/server/engine';
import { WITHDRAW } from '#lib/config';
import { redactPhone } from '#lib/format';
import { db as getDb } from '#lib/server/bindings';
import { BANK_BY_CODE, BANKS, isBankCode, normaliseBankNumber, type BankCode } from '#lib/banks';

export interface PayoutAccount {
	bankCode: BankCode;
	accountNumber: string;
	accountName: string;
}

export const load: PageServerLoad = async ({ locals }) => {
	const db = getDb();
	const userId = locals.user!.id;

	const [state, history, ledger, accounts] = await Promise.all([
		withdrawState(db, userId),
		payoutHistory(db, userId),
		recentLedger(db, userId),
		db
			.prepare(
				`SELECT bank_code, account_number, account_name FROM payout_accounts
				 WHERE user_id = ? ORDER BY created_at ASC`
			)
			.bind(userId)
			.all<{ bank_code: string; account_number: string; account_name: string }>()
	]);

	return {
		state,
		history,
		ledger,
		withdraw: WITHDRAW,
		accounts: (accounts.results ?? [])
			.filter((r) => isBankCode(r.bank_code))
			.map((r) => ({
				bankCode: r.bank_code as BankCode,
				accountNumber: redactPhone(r.account_number),
				accountName: r.account_name
			})) satisfies PayoutAccount[],
		banks: BANKS,
		payoutLocked: state.open.length > 0
	};
};

/** True while a payout is REQUESTED or PROCESSING and the destination must not move. */
async function hasOpenPayout(db: ReturnType<typeof getDb>, userId: string): Promise<boolean> {
	const open = await db
		.prepare(
			`SELECT 1 AS n FROM withdrawals
			 WHERE user_id = ? AND status IN ('REQUESTED', 'PROCESSING') LIMIT 1`
		)
		.bind(userId)
		.first<{ n: number }>();
	return Boolean(open);
}

function cleanPayoutName(raw: string): string | null {
	const collapsed = raw.replace(/\s+/g, ' ').trim();
	if (collapsed.length < 2 || collapsed.length > 60) return null;
	if (!/^[\p{L}][\p{L} .'-]*[\p{L}.]$/u.test(collapsed)) return null;
	return collapsed;
}

export const actions: Actions = {
	savePayout: async ({ request, locals }) => {
		const db = getDb();
		const form = await request.formData();
		const bankRaw = String(form.get('bank') ?? '').trim().toUpperCase();
		const rawNumber = String(form.get('number') ?? '').trim();
		const rawName = String(form.get('name') ?? '').trim();

		if (!isBankCode(bankRaw)) {
			return fail(400, { error: 'Choose GCash, Maya, or GoTyme Bank.', intent: 'payout' });
		}
		const bankCode = bankRaw;
		const bank = BANK_BY_CODE[bankCode];
		let accountNumber = normaliseBankNumber(bankCode, rawNumber);
		if (!accountNumber && !rawNumber) {
			const existing = await db
				.prepare(
					`SELECT account_number FROM payout_accounts
					 WHERE user_id = ? AND bank_code = ?`
				)
				.bind(locals.user!.id, bankCode)
				.first<{ account_number: string }>();
			if (existing) accountNumber = existing.account_number;
		}
		if (!accountNumber) {
			return fail(400, {
				error:
					bankCode === 'GTB'
						? 'Enter a valid GoTyme account number (9–16 digits).'
						: `Use a PH mobile number for ${bank.label}, e.g. 09171234567.`,
				intent: 'payout',
				bank: bankCode
			});
		}
		const accountName = cleanPayoutName(rawName);
		if (!accountName) {
			return fail(400, {
				error: `Enter the ${bank.label} account holder's real full name (letters, spaces, dots, hyphens).`,
				intent: 'payout',
				bank: bankCode
			});
		}

		if (!(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(locals.user!.id).first())) {
			return fail(400, { error: 'Account not found.', intent: 'payout' });
		}

		if (await hasOpenPayout(db, locals.user!.id)) {
			return fail(400, {
				error: 'Payout details are locked while a payout is in progress.',
				intent: 'payout',
				bank: bankCode
			});
		}

		const now = Date.now();
		await db
			.prepare(
				`INSERT INTO payout_accounts (user_id, bank_code, account_number, account_name, created_at, updated_at)
				 VALUES (?, ?, ?, ?, ?, ?)
				 ON CONFLICT(user_id, bank_code) DO UPDATE SET
				   account_number = excluded.account_number,
				   account_name = excluded.account_name,
				   updated_at = excluded.updated_at`
			)
			.bind(locals.user!.id, bankCode, accountNumber, accountName, now, now)
			.run();

		// Keep the legacy users columns mirroring GCash for older admin/report queries.
		if (bankCode === 'GCASH') {
			await db
				.prepare('UPDATE users SET gcash_number = ?, payout_name = ? WHERE id = ?')
				.bind(accountNumber, accountName, locals.user!.id)
				.run();
			locals.user!.gcash = accountNumber;
			locals.user!.payoutName = accountName;
		}

		return { savedPayout: true, bank: bankCode, bankLabel: bank.label, number: accountNumber, name: accountName };
	},

	removePayout: async ({ request, locals }) => {
		const db = getDb();
		const form = await request.formData();
		const bankRaw = String(form.get('bank') ?? '').trim().toUpperCase();
		if (!isBankCode(bankRaw)) {
			return fail(400, { error: 'Choose a payout account to remove.', intent: 'payout' });
		}
		if (await hasOpenPayout(db, locals.user!.id)) {
			return fail(400, {
				error: 'Payout details are locked while a payout is in progress.',
				intent: 'payout',
				bank: bankRaw
			});
		}
		await db
			.prepare('DELETE FROM payout_accounts WHERE user_id = ? AND bank_code = ?')
			.bind(locals.user!.id, bankRaw)
			.run();
		if (bankRaw === 'GCASH') {
			await db
				.prepare('UPDATE users SET gcash_number = NULL, payout_name = NULL WHERE id = ?')
				.bind(locals.user!.id)
				.run();
			locals.user!.gcash = null;
			locals.user!.payoutName = null;
		}
		return { removedPayout: true, bank: bankRaw, bankLabel: BANK_BY_CODE[bankRaw].label };
	},

	withdraw: async ({ request, locals }) => {
		const db = getDb();
		const form = await request.formData();
		const amount = Number(form.get('amount'));
		const bankRaw = String(form.get('bank') ?? '').trim().toUpperCase();
		if (!isBankCode(bankRaw)) {
			return fail(400, {
				error: 'Choose a payout account: GCash, Maya, or GoTyme.',
				intent: 'withdraw'
			});
		}
		const bank = BANK_BY_CODE[bankRaw];
		const account = await db
			.prepare(
				`SELECT account_number, account_name FROM payout_accounts
				 WHERE user_id = ? AND bank_code = ?`
			)
			.bind(locals.user!.id, bankRaw)
			.first<{ account_number: string; account_name: string }>();
		if (!account) {
			return fail(400, {
				error: `Add your ${bank.label} account in Payout details first.`,
				intent: 'withdraw'
			});
		}

		const result = await requestWithdrawal(
			db,
			locals.user!.id,
			amount,
			account.account_number,
			'earned',
			Date.now(),
			bankRaw,
			account.account_name
		);
		if (!result.ok) return fail(400, { error: result.error, intent: 'withdraw' });

		return {
			requested: result.data.net,
			fee: result.data.fee,
			amount,
			bankLabel: bank.label,
			number: account.account_number
		};
	},

	cancel: async ({ request, locals }) => {
		const db = getDb();
		const form = await request.formData();
		const id = String(form.get('id') ?? '');

		const result = await cancelWithdrawal(db, locals.user!.id, id);
		if (!result.ok) return fail(400, { error: result.error, intent: 'cancel' });
		return { cancelled: true };
	}
};
