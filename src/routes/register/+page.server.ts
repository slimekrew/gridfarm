import { fail, redirect } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import type { Actions, PageServerLoad } from './$types';
import { register, SESSION_COOKIE } from '#lib/server/auth';
import {
	bindingsAvailable,
	db as getDb,
	turnstileHostnames,
	turnstileSecret,
	turnstileSiteKey
} from '#lib/server/bindings';
import { checkRateLimit, rateLimitMessage } from '#lib/server/ratelimit';
import { verifyTurnstile } from '#lib/server/turnstile';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) redirect(303, '/dashboard');
	return {
		ref: (url.searchParams.get('ref') ?? '').toUpperCase().slice(0, 12),
		siteKey: turnstileSiteKey()
	};
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		if (!bindingsAvailable()) return fail(503, { error: 'Database is not available.', email: '', ref: '' });
		const db = getDb();
		const ip = getClientAddress();

		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();
		const password = String(form.get('password') ?? '');
		const refCode = String(form.get('ref') ?? '');

		if (env.AUTH_RATE_LIMITER) {
			const edge = await env.AUTH_RATE_LIMITER.limit({ key: `signup:${ip}` });
			if (!edge.success) {
				return fail(429, { error: 'Too many attempts. Please wait a minute and try again.', email, ref: refCode });
			}
		}

		const ipLimit = await checkRateLimit(db, `signup:ip:${ip}`, 5, 10 * 60_000);
		if (!ipLimit.allowed) {
			return fail(429, { error: rateLimitMessage(ipLimit.retryAfter), email, ref: refCode });
		}
		if (email) {
			const emailLimit = await checkRateLimit(db, `signup:email:${email.toLowerCase().slice(0, 200)}`, 3, 10 * 60_000);
			if (!emailLimit.allowed) {
				return fail(429, { error: rateLimitMessage(emailLimit.retryAfter), email, ref: refCode });
			}
		}

		const verification = await verifyTurnstile(form.get('cf-turnstile-response'), 'signup', ip, {
			secret: turnstileSecret(),
			hostnames: turnstileHostnames()
		});
		if (!verification.ok) {
			return fail(403, { error: verification.error, email, ref: refCode });
		}

		// A cheap device signal. A real build pairs this with Turnstile and an OTP.
		const deviceId = `${ip}:${request.headers.get('user-agent') ?? ''}`.slice(0, 120);

		const result = await register(db, { email, password, deviceId, refCode });
		if (!result.ok) {
			return fail(400, { error: result.error, email, ref: refCode });
		}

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
