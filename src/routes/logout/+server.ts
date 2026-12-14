import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { destroySession, SESSION_COOKIE } from '#lib/server/auth';

export const POST: RequestHandler = async ({ platform, cookies }) => {
	const db = platform?.env?.DB;
	const sid = cookies.get(SESSION_COOKIE);
	if (db) await destroySession(db, sid);
	cookies.delete(SESSION_COOKIE, { path: '/' });
	redirect(303, '/');
};
