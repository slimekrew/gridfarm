import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { activeSlotCounts, listFarms } from '#lib/server/engine';
import { TIERS, PAYOUT_INTERVAL_MS, multipleOf } from '#lib/config';
import { db as getDb } from '#lib/server/bindings';
import { createFarmOrder, expireStaleOrders, listVisibleOrders, reconcileUserOrders } from '#lib/server/payments';

export const load: PageServerLoad = async ({ locals }) => {
	const db = getDb();
	const userId = locals.user!.id;
	await expireStaleOrders(db, userId);

	const [counts, farms, pendingOrders] = await Promise.all([
		activeSlotCounts(db, userId),
		listFarms(db, userId),
		listVisibleOrders(db, userId)
	]);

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
