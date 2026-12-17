import type { PageServerLoad } from './$types';
import { listFarms, withdrawState } from '#lib/server/engine';
import { TIERS, TOTAL_SLOTS, WITHDRAW, TIER_BY_ID, REFERRAL } from '#lib/config';
import { db as getDb } from '#lib/server/bindings';
import { getPopup } from '#lib/server/popup';

export const load: PageServerLoad = async ({ locals }) => {
	const db = getDb();
	const userId = locals.user!.id;

	const [farms, withdrawal, popup] = await Promise.all([
		listFarms(db, userId),
		withdrawState(db, userId),
		getPopup(db)
	]);
	const slots: Record<string, number> = {};
	for (const farm of farms) slots[farm.tier] = (slots[farm.tier] ?? 0) + 1;

	const dailyTotal = farms.reduce((sum, f) => sum + f.daily, 0);
	const nextPayoutAt = farms.reduce<number | null>((soonest, farm) => {
		const at = farm.nextPayoutAt;
		if (!at) return soonest;
		return soonest === null || at < soonest ? at : soonest;
	}, null);

	const filled = Object.values(slots).reduce((a, b) => a + b, 0);

	// The cheapest farm the account can actually plant right now.
	const cheapest = TIERS.reduce((min, t) => (t.price < min.price ? t : min), TIERS[0]);

	return {
		farms,
		popup,
		withdrawal,
		dailyTotal,
		nextPayoutAt,
		filledSlots: filled,
		totalSlots: TOTAL_SLOTS,
		starterPrice: cheapest.price,
		starterDaily: cheapest.daily,
		withdrawMin: WITHDRAW.min,
		referralPercent: REFERRAL.percentLabel,
		topTierDaily: TIER_BY_ID.t4.daily
	};
};
