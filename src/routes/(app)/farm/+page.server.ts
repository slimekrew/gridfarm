import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { activeSlotCounts, listFarms, purchase } from '#lib/server/engine';
import { TIERS, PAYOUT_INTERVAL_MS, multipleOf } from '#lib/config';
import { db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals }) => {
	const db = getDb();
	const userId = locals.user!.id;

	const [counts, farms] = await Promise.all([activeSlotCounts(db, userId), listFarms(db, userId)]);

	return {
		tiers: TIERS.map((t) => ({
			...t,
			used: counts[t.id] ?? 0,
			multiple: Number(multipleOf(t).toFixed(1)),
			total: t.daily * t.days
		})),
		farms,
		payoutHours: PAYOUT_INTERVAL_MS / 3_600_000
	};
};

export const actions: Actions = {
	buy: async ({ request, locals }) => {
		const db = getDb();
		const form = await request.formData();
		const tier = String(form.get('tier') ?? '');

		const result = await purchase(db, locals.user!.id, tier);
		if (!result.ok) return fail(400, { error: result.error, tier });

		return {
			bought: tier,
			fromCredit: result.data.fromCredit,
			fromEarned: result.data.fromEarned
		};
	}
};
