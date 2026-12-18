import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { adminAdvance } from '#lib/server/engine';
import { sendWithdrawalViaGkas } from '#lib/server/payments';
import { sendAffiliateWithdrawalViaGkas } from '#lib/server/payouts';
import { adminAdvanceAffiliateWithdrawal } from '#lib/server/affiliates';
import { adminWithdrawalsPage, normaliseStatusFilter, parsePage, WITHDRAWAL_STATUS_FILTERS } from '#lib/server/admin';
import { db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) redirect(303, '/login');
	if (!locals.user.isAdmin) error(403, 'Admins only');
	const db = getDb();
	const status = normaliseStatusFilter(url.searchParams.get('status'));

	const requests = await adminWithdrawalsPage(db, parsePage(url), status);
	return { requests, status, filters: WITHDRAWAL_STATUS_FILTERS };
};

export const actions: Actions = {
	advance: async ({ request, locals }) => {
		if (!locals.user?.isAdmin) return fail(403, { error: 'Admins only' });
		const db = getDb();

		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const action = String(form.get('action') ?? '') as 'approve' | 'pay' | 'send' | 'reject' | 'gkas';

		if (action === 'gkas') {
			const result = id.startsWith('awd_')
				? await sendAffiliateWithdrawalViaGkas(db, id)
				: await sendWithdrawalViaGkas(db, id);
			if (!result.ok) return fail(400, { error: result.error });
			return { ok: true, status: result.status, providerOrderNo: result.providerOrderNo };
		}

		if (!['approve', 'pay', 'send', 'reject'].includes(action)) {
			return fail(400, { error: 'Unknown action.' });
		}

		const result = id.startsWith('awd_')
			? await adminAdvanceAffiliateWithdrawal(db, id, action as 'approve' | 'pay' | 'send' | 'reject')
			: await adminAdvance(db, id, action as 'approve' | 'pay' | 'send' | 'reject');
		if (!result.ok) return fail(400, { error: result.error });
		return { ok: true, status: result.data.status };
	}
};
