import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { getAccount } from '#lib/server/auth';
import { listNotifications } from '#lib/server/notifications';
import { accrueFarms } from '#lib/server/engine';
import { db as getDb } from '#lib/server/bindings';
import { redactPhone } from '#lib/format';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');
	const db = getDb();

	// Accrue and read the account in parallel; only re-read when a farm actually
	// credited this request (rare, once per day per farm) so the common path is
	// one D1 round trip instead of two serial ones.
	const [accrual, initialAccount, notifications] = await Promise.all([
		accrueFarms(db, locals.user.id),
		getAccount(db, locals.user.id),
		listNotifications(db, locals.user.id)
	]);
	const account =
		accrual.credited > 0 ? await getAccount(db, locals.user.id) : initialAccount;

	const user = {
		...locals.user,
		phone: redactPhone(locals.user.phone),
		gcash: locals.user.gcash ? redactPhone(locals.user.gcash) : null
	};
	return { user, account, notifications, settledPayments: locals.settledPayments ?? [] };
};
