import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { register, SESSION_COOKIE } from '#lib/server/auth';
import { bindingsAvailable, db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) redirect(303, '/dashboard');
	return { ref: (url.searchParams.get('ref') ?? '').toUpperCase().slice(0, 12) };
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		if (!bindingsAvailable()) return fail(503, { error: 'Database is not available.' });
		const db = getDb();

		const form = await request.formData();
		const email = String(form.get('email') ?? '');
		const phone = String(form.get('phone') ?? '');
		const password = String(form.get('password') ?? '');
		const refCode = String(form.get('ref') ?? '');
		// A cheap device signal. A real build pairs this with Turnstile and an OTP.
		const deviceId = `${getClientAddress()}:${request.headers.get('user-agent') ?? ''}`.slice(0, 120);

		const result = await register(db, { email, phone, password, deviceId, refCode });
		if (!result.ok) {
			return fail(400, { error: result.error, email, phone, ref: refCode });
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
