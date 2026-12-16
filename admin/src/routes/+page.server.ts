import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { adminAdvance, adminQueue, runDailyTick } from '#lib/server/engine';
import { db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');
	if (!locals.user.isAdmin) error(403, 'Admins only');
	const db = getDb();

	const queue = await adminQueue(db);
	const totals = queue.reduce(
		(acc: { count: number; gross: number; net: number; review: number }, row) => {
			acc.count += 1;
			acc.gross += row.amount;
			acc.net += row.net;
			if (row.review) acc.review += 1;
			return acc;
		},
		{ count: 0, gross: 0, net: 0, review: 0 }
	);

	return { queue, totals };
};

export const actions: Actions = {
	advance: async ({ request, locals }) => {
		if (!locals.user?.isAdmin) return fail(403, { error: 'Admins only' });
		const db = getDb();

		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const action = String(form.get('action') ?? '') as 'approve' | 'send' | 'reject';

		if (!['approve', 'send', 'reject'].includes(action)) {
			return fail(400, { error: 'Unknown action.' });
		}

		const result = await adminAdvance(db, id, action);
		if (!result.ok) return fail(400, { error: result.error });
		return { ok: true, status: result.data.status };
	},

	tick: async ({ locals }) => {
		if (!locals.user?.isAdmin) return fail(403, { error: 'Admins only' });
		const db = getDb();
		const summary = await runDailyTick(db);
		return { tick: summary };
	}
};
