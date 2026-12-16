import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getPopup, savePopup } from '#lib/server/popup';
import { db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');
	if (!locals.user.isAdmin) error(403, 'Admins only');
	const db = getDb();

	return { popup: await getPopup(db) };
};

export const actions: Actions = {
	save: async ({ request, locals }) => {
		if (!locals.user?.isAdmin) return fail(403, { error: 'Admins only' });
		const db = getDb();
		const form = await request.formData();

		const result = await savePopup(db, {
			enabled: form.get('enabled') === 'on',
			title: String(form.get('title') ?? ''),
			body: String(form.get('body') ?? ''),
			ctaLabel: String(form.get('ctaLabel') ?? ''),
			ctaHref: String(form.get('ctaHref') ?? '')
		});
		if (!result.ok) return fail(400, { error: result.error });

		return { saved: true, popup: result.data };
	}
};
