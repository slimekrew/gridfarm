import type { PageServerLoad } from './$types';
import { getAccount } from '#lib/server/auth';
import { listFarms, withdrawState, activeSlotCounts } from '#lib/server/engine';
import { TIERS, TOTAL_SLOTS, WITHDRAW } from '#lib/config';
import { db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals }) => {
	const db = getDb();
	const userId = locals.user!.id;

	const [account, farms, withdrawal, slots, bonusRows] = await Promise.all([
		getAccount(db, userId),
		listFarms(db, userId),
		withdrawState(db, userId),
		activeSlotCounts(db, userId),
		db
			.prepare('SELECT stage, status, kind FROM bonuses WHERE user_id = ? ORDER BY stage')
			.bind(userId)
			.all<{ stage: number; status: string; kind: string }>()
	]);

	const dailyTotal = farms.reduce((sum, f) => sum + f.daily, 0);
	const filled = Object.values(slots).reduce((a, b) => a + b, 0);
	const bonuses = bonusRows.results ?? [];
	const unlocked = bonuses.filter((b) => b.status === 'UNLOCKED').length;

	// Distance to the next tier: what an upgrade prompt is actually built from.
	const currentTop = farms.reduce((max, f) => {
		const idx = TIERS.findIndex((t) => t.id === f.tier);
		return Math.max(max, idx);
	}, -1);
	const nextTier = TIERS[Math.min(currentTop + 1, TIERS.length - 1)];

	return {
		account,
		farms,
		withdrawal,
		dailyTotal,
		filledSlots: filled,
		totalSlots: TOTAL_SLOTS,
		slots,
		bonus: { unlocked, total: 4 },
		nextTier,
		withdrawMin: WITHDRAW.min
	};
};
