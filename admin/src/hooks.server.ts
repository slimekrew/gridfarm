import type { Handle } from '@sveltejs/kit/hooks';
import { redirect } from '@sveltejs/kit';
import { resolveSession, destroySession, SESSION_COOKIE } from '#lib/server/auth';
import { bindingsAvailable, db as getDb } from '#lib/server/bindings';

export const handle: Handle = async ({ event, resolve }) => {
	if (!bindingsAvailable()) {
		event.locals.user = null;
		return resolve(event);
	}

	const db = getDb();
	const sessionId = event.cookies.get(SESSION_COOKIE);
	const user = await resolveSession(db, sessionId);

	if (user) {
		event.locals.user = user;
	} else {
		event.locals.user = null;
		if (sessionId) {
			await destroySession(db, sessionId);
			event.cookies.delete(SESSION_COOKIE, { path: '/' });
		}
	}

	const path = event.url.pathname;
	const publicPath = path === '/login' || path === '/logout';
	if (!publicPath) {
		if (!event.locals.user) redirect(303, '/login');
		if (!event.locals.user.isAdmin) {
			event.locals.user = null;
			redirect(303, '/login');
		}
	}

	const response = await resolve(event);
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'no-referrer');
	response.headers.set('Cache-Control', 'private, no-store');
	return response;
};
