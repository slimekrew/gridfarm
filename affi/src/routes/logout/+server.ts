import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { AFFILIATE_SESSION_COOKIE, destroyAffiliateSession } from '#lib/server/affiliates';
import { bindingsAvailable, db as getDb } from '../../lib/server/bindings';

export const POST: RequestHandler = async ({ cookies }) => {
	const sid = cookies.get(AFFILIATE_SESSION_COOKIE);
	if (bindingsAvailable()) await destroyAffiliateSession(getDb(), sid);
	cookies.delete(AFFILIATE_SESSION_COOKIE, { path: '/' });
	redirect(303, '/login');
};
