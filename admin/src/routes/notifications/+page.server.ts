import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { listRecentNotifications, sendNotification } from '#lib/server/notifications';
import { db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');
	if (!locals.user.isAdmin) error(403, 'Admins only');
	const db = getDb();
	return { recent: await listRecentNotifications(db, 25) };
};

export const actions: Actions = {
	send: async ({ request, locals }) => {
		if (!locals.user?.isAdmin) return fail(403, { error: 'Admins only' });
		const db = getDb();
		const form = await request.formData();
		const result = await sendNotification(db, {
			title: String(form.get('title') ?? ''),
			body: String(form.get('content') ?? '')
		});
		if (!result.ok) return fail(400, { error: result.error });
		return { sent: true, notification: result.notification };
	}
};
