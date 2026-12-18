import type { Handle } from '@sveltejs/kit/hooks';
import { redirect } from '@sveltejs/kit';
import {
	AFFILIATE_SESSION_COOKIE,
	destroyAffiliateSession,
	resolveAffiliateSession
} from '#lib/server/affiliates';
import { bindingsAvailable, db as getDb } from './lib/server/bindings';

export const handle: Handle = async ({ event, resolve }) => {
	if (!bindingsAvailable()) {
		event.locals.affiliate = null;
		return resolve(event);
	}

	const db = getDb();
	const sessionId = event.cookies.get(AFFILIATE_SESSION_COOKIE);
	const affiliate = await resolveAffiliateSession(db, sessionId);

	if (affiliate) {
		event.locals.affiliate = affiliate;
	} else {
		event.locals.affiliate = null;
		if (sessionId) {
			await destroyAffiliateSession(db, sessionId);
			event.cookies.delete(AFFILIATE_SESSION_COOKIE, { path: '/' });
		}
	}

	const path = event.url.pathname;
	if (path !== '/login' && !event.locals.affiliate) {
		redirect(303, '/login');
	}

	const response = await resolve(event);
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'no-referrer');
	response.headers.set('Cache-Control', 'private, no-store');
	return response;
};
