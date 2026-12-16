import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { login, destroySession, resolveSession, SESSION_COOKIE } from '#lib/server/auth';
import { bindingsAvailable, db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user?.isAdmin) redirect(303, '/');
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		if (!bindingsAvailable()) return fail(503, { error: 'Database is not available.', email: '' });
		const db = getDb();

		const form = await request.formData();
		const email = String(form.get('email') ?? '');
		const password = String(form.get('password') ?? '');

		const result = await login(db, email, password);
		if (!result.ok) return fail(400, { error: result.error, email });

		const user = await resolveSession(db, result.sessionId);
		if (!user?.isAdmin) {
			await destroySession(db, result.sessionId);
			return fail(403, { error: 'This account is not an admin.', email });
		}

		cookies.set(SESSION_COOKIE, result.sessionId, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: true,
			maxAge: 60 * 60 * 24 * 30
		});

		redirect(303, '/');
	}
};
