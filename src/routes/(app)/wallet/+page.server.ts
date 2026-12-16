import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { cancelWithdrawal, payoutHistory, recentLedger, requestWithdrawal, withdrawState } from '#lib/server/engine';
import { WITHDRAW } from '#lib/config';
import { db as getDb } from '#lib/server/bindings';
import { normalisePhone } from '#lib/server/crypto';
import { expireStaleOrders } from '#lib/server/payments';

export const load: PageServerLoad = async ({ locals }) => {
	const db = getDb();
	const userId = locals.user!.id;
	await expireStaleOrders(db, userId);

	const [state, history, ledger] = await Promise.all([
		withdrawState(db, userId),
		payoutHistory(db, userId),
		recentLedger(db, userId)
	]);

	return {
		state,
		history,
		ledger,
		withdraw: WITHDRAW,
		gcash: locals.user!.gcash,
		payoutLocked: state.open.length > 0,
		payoutName: locals.user!.payoutName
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
		const rawNumber = String(form.get('gcash') ?? '').trim();
		const rawName = String(form.get('name') ?? '').trim();

		const gcash = normalisePhone(rawNumber);
		if (!gcash) {
			return fail(400, {
				error: 'Use a PH mobile number, e.g. 09171234567.',
				intent: 'payout'
			});
		}
		const payoutName = cleanPayoutName(rawName);
		if (!payoutName) {
			return fail(400, {
				error: 'Enter the GCash account holder\'s real full name (letters, spaces, dots, hyphens).',
				intent: 'payout'
			});
		}

		if (!(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(locals.user!.id).first())) {
			return fail(400, { error: 'Account not found.', intent: 'payout' });
		}

		if (await hasOpenPayout(db, locals.user!.id)) {
			return fail(400, {
				error: 'Payout details are locked while a payout is in progress.',
				intent: 'payout'
			});
		}

		await db
			.prepare('UPDATE users SET gcash_number = ?, payout_name = ? WHERE id = ?')
			.bind(gcash, payoutName, locals.user!.id)
			.run();

		locals.user!.gcash = gcash;
		locals.user!.payoutName = payoutName;

		return { savedPayout: true, gcash, payoutName };
	},

	withdraw: async ({ request, locals }) => {
		const db = getDb();
		const form = await request.formData();
		const amount = Number(form.get('amount'));
		const source = 'earned' as const;

		const row = await db
			.prepare('SELECT gcash_number, payout_name FROM users WHERE id = ?')
			.bind(locals.user!.id)
			.first<{ gcash_number: string | null; payout_name: string | null }>();
		const destination = row?.gcash_number ?? '';
		if (!destination || !row?.payout_name) {
			return fail(400, {
				error: 'Save your GCash number and account name in Payout details first.',
				intent: 'withdraw'
			});
		}

		const result = await requestWithdrawal(db, locals.user!.id, amount, destination, source);
		if (!result.ok) return fail(400, { error: result.error, intent: 'withdraw' });

		return { requested: result.data.net, fee: result.data.fee, amount };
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
