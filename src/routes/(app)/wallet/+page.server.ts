import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getAccount } from '#lib/server/auth';
import {
	cancelWithdrawal,
	deposit,
	payoutHistory,
	recentLedger,
	requestWithdrawal,
	withdrawState
} from '#lib/server/engine';
import { WITHDRAW } from '#lib/config';

export const load: PageServerLoad = async ({ locals, platform }) => {
	const db = platform!.env.DB;
	const userId = locals.user!.id;

	const [account, state, history, ledger] = await Promise.all([
		getAccount(db, userId),
		withdrawState(db, userId),
		payoutHistory(db, userId),
		recentLedger(db, userId)
	]);

	return {
		account,
		state,
		history,
		ledger,
		withdraw: WITHDRAW,
		gcash: locals.user!.gcash,
		gcashLocked: locals.user!.gcashLocked
	};
};

export const actions: Actions = {
	topup: async ({ request, locals, platform }) => {
		const db = platform!.env.DB;
		const form = await request.formData();
		const amount = Number(form.get('amount'));

		const result = await deposit(db, locals.user!.id, amount);
		if (!result.ok) return fail(400, { error: result.error, intent: 'topup' });
		return { toppedUp: amount };
	},

	withdraw: async ({ request, locals, platform }) => {
		const db = platform!.env.DB;
		const form = await request.formData();
		const amount = Number(form.get('amount'));
		const destination = String(form.get('destination') ?? '').trim();

		if (!/^09\d{9}$/.test(destination)) {
			return fail(400, {
				error: 'Payout number must be a PH mobile number, e.g. 09171234567.',
				intent: 'withdraw'
			});
		}

		const result = await requestWithdrawal(db, locals.user!.id, amount, destination);
		if (!result.ok) return fail(400, { error: result.error, intent: 'withdraw' });

		// Lock the payout destination on the first request. A stolen session must not
		// be able to redirect a wallet that already has history behind it.
		await db
			.prepare('UPDATE users SET gcash_number = ?, gcash_locked = 1 WHERE id = ? AND gcash_locked = 0')
			.bind(destination, locals.user!.id)
			.run();

		return { requested: result.data.net, fee: result.data.fee };
	},

	cancel: async ({ request, locals, platform }) => {
		const db = platform!.env.DB;
		const form = await request.formData();
		const id = String(form.get('id') ?? '');

		const result = await cancelWithdrawal(db, locals.user!.id, id);
		if (!result.ok) return fail(400, { error: result.error, intent: 'cancel' });
		return { cancelled: true };
	}
};
