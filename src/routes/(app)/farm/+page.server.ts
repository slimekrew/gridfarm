import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { listFarms } from '#lib/server/engine';
import { TIERS, PAYOUT_INTERVAL_MS, multipleOf } from '#lib/config';
import { db as getDb } from '#lib/server/bindings';
import { createFarmOrder, listVisibleOrders, reconcileUserOrders } from '#lib/server/payments';

export const load: PageServerLoad = async ({ locals }) => {
	const db = getDb();
	const userId = locals.user!.id;

	// listVisibleOrders already filters expired rows; createFarmOrder handles
	// expiry before inserting, so the page load does not need an expiry write.
	const [farms, pendingOrders] = await Promise.all([
		listFarms(db, userId),
		listVisibleOrders(db, userId)
	]);
	const counts: Record<string, number> = {};
	for (const farm of farms) counts[farm.tier] = (counts[farm.tier] ?? 0) + 1;

	return {
		tiers: TIERS.map((t) => ({
			...t,
			used: counts[t.id] ?? 0,
			multiple: Number(multipleOf(t).toFixed(1)),
			total: t.daily * t.days
		})),
		farms,
		pendingOrders,
		payoutHours: PAYOUT_INTERVAL_MS / 3_600_000
	};
};

export const actions: Actions = {
	buy: async ({ request, locals }) => {
		const db = getDb();
		const form = await request.formData();
		const tier = String(form.get('tier') ?? '');

		const result = await createFarmOrder(db, locals.user!.id, tier);
		if (!result.ok) return fail(400, { error: result.error, tier });
		const paymentUrl = result.order.paymentUrl ?? '';
		if (!/^https?:\/\//i.test(paymentUrl)) {
			return fail(400, { error: 'Payment link was not created. Try again.', tier });
		}

		redirect(303, paymentUrl, { external: true });
	},

	check: async ({ locals }) => {
		const db = getDb();
		const result = await reconcileUserOrders(db, locals.user!.id, { force: true, limit: 6 });
		return { checked: true, boughtTiers: result.boughtTiers };
	}
};
