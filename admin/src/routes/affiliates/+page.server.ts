import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	adminAdvanceAffiliateWithdrawal,
	createAffiliate,
	listAffiliatesForAdmin,
	listAffiliateWithdrawalsForAdmin
} from '#lib/server/affiliates';
import { db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');
	if (!locals.user.isAdmin) error(403, 'Admins only');
	const db = getDb();
	const [affiliates, withdrawals] = await Promise.all([
		listAffiliatesForAdmin(db, 200),
		listAffiliateWithdrawalsForAdmin(db, 100)
	]);
	return { affiliates, withdrawals };
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		if (!locals.user?.isAdmin) return fail(403, { error: 'Admins only' });
		const form = await request.formData();
		const username = String(form.get('username') ?? '');
		const password = String(form.get('password') ?? '');
		const result = await createAffiliate(getDb(), username, password, locals.user.id);
		if (!result.ok) return fail(400, { error: result.error, intent: 'create', username });
		return {
			created: true,
			username: result.data.username,
			referralCode: result.data.referralCode
		};
	},
	advance: async ({ request, locals }) => {
		if (!locals.user?.isAdmin) return fail(403, { error: 'Admins only' });
		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const action = String(form.get('action') ?? '') as 'approve' | 'pay' | 'send' | 'reject';
		if (!['approve', 'pay', 'send', 'reject'].includes(action)) {
			return fail(400, { error: 'Unknown action.' });
		}
		const result = await adminAdvanceAffiliateWithdrawal(getDb(), id, action);
		if (!result.ok) return fail(400, { error: result.error });
		return { advanced: true, status: result.data.status };
	}
};
