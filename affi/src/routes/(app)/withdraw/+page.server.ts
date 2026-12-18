import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	affiliatePayoutHistory,
	affiliateWithdrawState,
	cancelAffiliateWithdrawal,
	getAffiliateAccount,
	requestAffiliateWithdrawal
} from '#lib/server/affiliates';
import { WITHDRAW } from '#lib/config';
import { redactPhone } from '#lib/format';
import { db as getDb } from '../../../lib/server/bindings';
import { BANK_BY_CODE, BANKS, isBankCode, normaliseBankNumber, type BankCode } from '#lib/banks';

export interface PayoutAccount {
	bankCode: BankCode;
	accountNumber: string;
	accountName: string;
}

export const load: PageServerLoad = async ({ locals }) => {
	const db = getDb();
	const affiliateId = locals.affiliate!.id;

	const [state, history, account, accounts] = await Promise.all([
		affiliateWithdrawState(db, affiliateId),
		affiliatePayoutHistory(db, affiliateId),
		getAffiliateAccount(db, affiliateId),
		db
			.prepare(
				`SELECT bank_code, account_number, account_name FROM affiliate_payout_accounts
				 WHERE affiliate_id = ? ORDER BY created_at ASC`
			)
			.bind(affiliateId)
			.all<{ bank_code: string; account_number: string; account_name: string }>()
	]);

	return {
		state: { ...state, hasFarm: true },
		history,
		ledger: [],
		account,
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

async function hasOpenPayout(db: ReturnType<typeof getDb>, affiliateId: string): Promise<boolean> {
	const open = await db
		.prepare(
			`SELECT 1 AS n FROM affiliate_withdrawals
			 WHERE affiliate_id = ? AND status IN ('REQUESTED', 'PROCESSING') LIMIT 1`
		)
		.bind(affiliateId)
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
		const affiliateId = locals.affiliate!.id;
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
					`SELECT account_number FROM affiliate_payout_accounts
					 WHERE affiliate_id = ? AND bank_code = ?`
				)
				.bind(affiliateId, bankCode)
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

		if (await hasOpenPayout(db, affiliateId)) {
			return fail(400, {
				error: 'Payout details are locked while a payout is in progress.',
				intent: 'payout',
				bank: bankCode
			});
		}

		const now = Date.now();
		await db
			.prepare(
				`INSERT INTO affiliate_payout_accounts (affiliate_id, bank_code, account_number, account_name, created_at, updated_at)
				 VALUES (?, ?, ?, ?, ?, ?)
				 ON CONFLICT(affiliate_id, bank_code) DO UPDATE SET
				   account_number = excluded.account_number,
				   account_name = excluded.account_name,
				   updated_at = excluded.updated_at`
			)
			.bind(affiliateId, bankCode, accountNumber, accountName, now, now)
			.run();

		return { savedPayout: true, bank: bankCode, bankLabel: bank.label, number: accountNumber, name: accountName };
	},

	removePayout: async ({ request, locals }) => {
		const db = getDb();
		const affiliateId = locals.affiliate!.id;
		const form = await request.formData();
		const bankRaw = String(form.get('bank') ?? '').trim().toUpperCase();
		if (!isBankCode(bankRaw)) {
			return fail(400, { error: 'Choose a payout account to remove.', intent: 'payout' });
		}
		if (await hasOpenPayout(db, affiliateId)) {
			return fail(400, {
				error: 'Payout details are locked while a payout is in progress.',
				intent: 'payout',
				bank: bankRaw
			});
		}
		await db
			.prepare('DELETE FROM affiliate_payout_accounts WHERE affiliate_id = ? AND bank_code = ?')
			.bind(affiliateId, bankRaw)
			.run();
		return { removedPayout: true, bank: bankRaw, bankLabel: BANK_BY_CODE[bankRaw].label };
	},

	withdraw: async ({ request, locals }) => {
		const db = getDb();
		const affiliateId = locals.affiliate!.id;
		const form = await request.formData();
		const amount = Number(form.get('amount'));
		const bankRaw = String(form.get('bank') ?? '').trim().toUpperCase();
		if (!isBankCode(bankRaw)) {
			return fail(400, { error: 'Choose a payout account: GCash, Maya, or GoTyme.', intent: 'withdraw' });
		}
		const bank = BANK_BY_CODE[bankRaw];
		const account = await db
			.prepare(
				`SELECT account_number, account_name FROM affiliate_payout_accounts
				 WHERE affiliate_id = ? AND bank_code = ?`
			)
			.bind(affiliateId, bankRaw)
			.first<{ account_number: string; account_name: string }>();
		if (!account) {
			return fail(400, {
				error: `Add your ${bank.label} account in Payout details first.`,
				intent: 'withdraw'
			});
		}

		const result = await requestAffiliateWithdrawal(
			db,
			affiliateId,
			amount,
			account.account_number,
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
		const result = await cancelAffiliateWithdrawal(db, locals.affiliate!.id, id);
		if (!result.ok) return fail(400, { error: result.error, intent: 'cancel' });
		return { cancelled: true };
	}
};
