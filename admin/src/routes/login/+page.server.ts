import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { authenticate, createSession, SESSION_COOKIE } from '#lib/server/auth';
import { bindingsAvailable, db as getDb } from '#lib/server/bindings';
import { checkRateLimit, rateLimitMessage } from '#lib/server/ratelimit';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user?.isAdmin) redirect(303, '/');
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		if (!bindingsAvailable()) return fail(503, { error: 'Database is not available.', email: '' });
		const db = getDb();
		const ip = getClientAddress();

		const form = await request.formData();
		const email = String(form.get('email') ?? '');
		const password = String(form.get('password') ?? '');

		// Brute-force limits on the admin desk, same D1 fixed-window counters as
		// the main site: per-IP and per-email.
		const ipLimit = await checkRateLimit(db, `admin-login:ip:${ip}`, 10, 10 * 60_000);
		if (!ipLimit.allowed) {
			return fail(429, { error: rateLimitMessage(ipLimit.retryAfter), email });
		}
		if (email) {
			const emailLimit = await checkRateLimit(
				db,
				`admin-login:email:${email.trim().toLowerCase().slice(0, 200)}`,
				5,
				10 * 60_000
			);
			if (!emailLimit.allowed) {
				return fail(429, { error: rateLimitMessage(emailLimit.retryAfter), email });
			}
		}

		const auth = await authenticate(db, email, password);
		if (!auth.ok) return fail(400, { error: auth.error, email });
		if (!auth.isAdmin) return fail(403, { error: 'This account is not an admin.', email });

		const sessionId = await createSession(db, auth.userId);

		cookies.set(SESSION_COOKIE, sessionId, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: true,
			maxAge: 60 * 60 * 24 * 30
		});

		redirect(303, '/');
	}
};
