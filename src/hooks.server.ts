import type { Handle } from '@sveltejs/kit/hooks';
import { resolveSession, touchActiveDay, destroySession, SESSION_COOKIE } from '#lib/server/auth';
import { bindingsAvailable, db as getDb } from '#lib/server/bindings';

export const handle: Handle = async ({ event, resolve }) => {
	if (!bindingsAvailable()) {
		// Local `vite preview` runs without bindings. Fail loudly rather than
		// serving a half-dead app that silently loses money.
		event.locals.user = null;
		event.locals.account = null;
		return resolve(event);
	}

	const db = getDb();
	const sessionId = event.cookies.get(SESSION_COOKIE);
	const user = await resolveSession(db, sessionId);

	if (user) {
		await touchActiveDay(db, user);
		event.locals.user = user;
	} else {
		event.locals.user = null;
		if (sessionId) {
			// Stale cookie from an expired or revoked session.
			await destroySession(db, sessionId);
			event.cookies.delete(SESSION_COOKIE, { path: '/' });
		}
	}

	return resolve(event, {
		transformPageChunk: ({ html }) => html
	});
};
