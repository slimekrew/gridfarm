import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { destroySession, SESSION_COOKIE } from '#lib/server/auth';
import { bindingsAvailable, db as getDb } from '#lib/server/bindings';

export const POST: RequestHandler = async ({ cookies }) => {
	const sid = cookies.get(SESSION_COOKIE);
	if (bindingsAvailable()) await destroySession(getDb(), sid);
	cookies.delete(SESSION_COOKIE, { path: '/' });
	redirect(303, '/login');
};
