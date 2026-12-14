import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getAccount } from '#lib/server/auth';
import { activeSlotCounts, listFarms, purchase } from '#lib/server/engine';
import { TIERS, multipleOf } from '#lib/config';
import { db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals }) => {
	const db = getDb();
	const userId = locals.user!.id;

	const [account, counts, farms] = await Promise.all([
		getAccount(db, userId),
		activeSlotCounts(db, userId),
		listFarms(db, userId)
	]);

	return {
		account,
		tiers: TIERS.map((t) => ({
			...t,
			used: counts[t.id] ?? 0,
			multiple: Number(multipleOf(t).toFixed(1)),
			total: t.daily * t.days
		})),
		farms
	};
};

export const actions: Actions = {
	buy: async ({ request, locals }) => {
		const db = getDb();
		const form = await request.formData();
		const tier = String(form.get('tier') ?? '');

		const result = await purchase(db, locals.user!.id, tier);
		if (!result.ok) return fail(400, { error: result.error, tier });

		return { bought: tier, creditUsed: result.data.upgradeCreditUsed };
	}
};
