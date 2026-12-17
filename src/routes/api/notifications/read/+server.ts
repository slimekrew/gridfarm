import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { markNotificationsRead } from '#lib/server/notifications';
import { db as getDb } from '#lib/server/bindings';

export const POST: RequestHandler = async ({ locals }) => {
	if (!locals.user) return json({ error: 'unauthorized' }, { status: 401 });
	try {
		await markNotificationsRead(getDb(), locals.user.id);
	} catch {
		return json({ ok: false }, { status: 500 });
	}
	return json({ ok: true });
};
