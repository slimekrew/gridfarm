import type { Handle } from '@sveltejs/kit/hooks';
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

	return resolve(event);
};
