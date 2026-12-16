import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { adminPaymentsPage, adminWebhookEventsPage, parsePage } from '#lib/server/admin';
import { db as getDb } from '#lib/server/bindings';
import { expireStaleOrders } from '#lib/server/payments';
import { getBalance, gkasConfigured } from '#lib/server/gkas';

function parseOtherPage(url: URL, name: string): number {
	const raw = Number(url.searchParams.get(name) ?? '1');
	if (!Number.isFinite(raw)) return 1;
	return Math.max(1, Math.floor(raw));
}

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) redirect(303, '/login');
	if (!locals.user.isAdmin) error(403, 'Admins only');
	const db = getDb();
	await expireStaleOrders(db);

	const [orders, events, balance] = await Promise.all([
		adminPaymentsPage(db, parsePage(url)),
		adminWebhookEventsPage(db, parseOtherPage(url, 'epage')),
		gkasConfigured() ? getBalance() : Promise.resolve(null)
	]);

	return { orders, events, balance };
};
