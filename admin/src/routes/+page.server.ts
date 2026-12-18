import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { adminAdvance, runDailyTick } from '#lib/server/engine';
import { adminAdvanceAffiliateWithdrawal } from '#lib/server/affiliates';
import { adminQueuePage, adminQueueStats, parsePage } from '#lib/server/admin';
import { db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) redirect(303, '/login');
	if (!locals.user.isAdmin) error(403, 'Admins only');
	const db = getDb();

	const queue = await adminQueuePage(db, parsePage(url));
	const totals = await adminQueueStats(db);

	return { queue, totals };
};

export const actions: Actions = {
	advance: async ({ request, locals }) => {
		if (!locals.user?.isAdmin) return fail(403, { error: 'Admins only' });
		const db = getDb();

		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const action = String(form.get('action') ?? '') as 'approve' | 'pay' | 'send' | 'reject';

		if (!['approve', 'pay', 'send', 'reject'].includes(action)) {
			return fail(400, { error: 'Unknown action.' });
		}

		const result = id.startsWith('awd_')
			? await adminAdvanceAffiliateWithdrawal(db, id, action)
			: await adminAdvance(db, id, action);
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
