import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	AFFILIATE_SESSION_COOKIE,
	authenticateAffiliate,
	createAffiliateSession
} from '#lib/server/affiliates';
import { bindingsAvailable, db as getDb } from '../../lib/server/bindings';
import { checkRateLimit, rateLimitMessage } from '#lib/server/ratelimit';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.affiliate) redirect(303, '/');
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		if (!bindingsAvailable()) return fail(503, { error: 'Database is not available.', username: '' });
		const db = getDb();
		const ip = getClientAddress();
		const form = await request.formData();
		const username = String(form.get('username') ?? '').trim();
		const password = String(form.get('password') ?? '');

		const ipLimit = await checkRateLimit(db, `affi-login:ip:${ip}`, 10, 10 * 60_000);
		if (!ipLimit.allowed) {
			return fail(429, { error: rateLimitMessage(ipLimit.retryAfter), username });
		}
		if (username) {
			const userLimit = await checkRateLimit(
				db,
				`affi-login:user:${username.toLowerCase().slice(0, 60)}`,
				5,
				10 * 60_000
			);
			if (!userLimit.allowed) {
				return fail(429, { error: rateLimitMessage(userLimit.retryAfter), username });
			}
		}

		const auth = await authenticateAffiliate(db, username, password);
		if (!auth.ok) return fail(400, { error: auth.error, username });

		const sessionId = await createAffiliateSession(db, auth.data.id);
		cookies.set(AFFILIATE_SESSION_COOKIE, sessionId, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: true,
			maxAge: 60 * 60 * 24 * 30
		});
		redirect(303, '/');
	}
};
