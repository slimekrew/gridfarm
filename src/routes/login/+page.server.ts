import { fail, redirect } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import type { Actions, PageServerLoad } from './$types';
import { login, SESSION_COOKIE } from '#lib/server/auth';
import {
	bindingsAvailable,
	db as getDb,
	turnstileHostnames,
	turnstileSecret,
	turnstileSiteKey
} from '#lib/server/bindings';
import { checkRateLimit, rateLimitMessage } from '#lib/server/ratelimit';
import { verifyTurnstile } from '#lib/server/turnstile';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user) redirect(303, '/dashboard');
	return { siteKey: turnstileSiteKey() };
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		if (!bindingsAvailable()) return fail(503, { error: 'Database is not available.', email: '' });
		const db = getDb();
		const ip = getClientAddress();

		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();
		const password = String(form.get('password') ?? '');

		if (env.AUTH_RATE_LIMITER) {
			const edge = await env.AUTH_RATE_LIMITER.limit({ key: `login:${ip}` });
			if (!edge.success) {
				return fail(429, { error: 'Too many attempts. Please wait a minute and try again.', email });
			}
		}

		const ipLimit = await checkRateLimit(db, `login:ip:${ip}`, 10, 10 * 60_000);
		if (!ipLimit.allowed) {
			return fail(429, { error: rateLimitMessage(ipLimit.retryAfter), email });
		}
		if (email) {
			const emailLimit = await checkRateLimit(db, `login:email:${email.toLowerCase().slice(0, 200)}`, 5, 10 * 60_000);
			if (!emailLimit.allowed) {
				return fail(429, { error: rateLimitMessage(emailLimit.retryAfter), email });
			}
		}

		const verification = await verifyTurnstile(form.get('cf-turnstile-response'), 'login', ip, {
			secret: turnstileSecret(),
			hostnames: turnstileHostnames()
		});
		if (!verification.ok) {
			return fail(403, { error: verification.error, email });
		}

		const result = await login(db, email, password);
		if (!result.ok) return fail(400, { error: result.error, email });

		cookies.set(SESSION_COOKIE, result.sessionId, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: true,
			maxAge: 60 * 60 * 24 * 30
		});

		redirect(303, '/dashboard');
	}
};
