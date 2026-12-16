import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { getAccount } from '#lib/server/auth';
import { accrueFarms } from '#lib/server/engine';
import { db as getDb } from '#lib/server/bindings';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');
	const db = getDb();

	// Pay any farm whose 24h window has opened before the page is rendered, so a
	// balance on screen is never a day stale.
	await accrueFarms(db, locals.user.id);
	const account = await getAccount(db, locals.user.id);

	return { user: locals.user, account, settledPayments: locals.settledPayments ?? [] };
};
