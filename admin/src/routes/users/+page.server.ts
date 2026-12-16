import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { adminUsersPage, parsePage } from '#lib/server/admin';
import { db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) redirect(303, '/login');
	if (!locals.user.isAdmin) error(403, 'Admins only');
	const db = getDb();

	const users = await adminUsersPage(db, parsePage(url));
	return { users };
};
