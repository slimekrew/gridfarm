import type { PageServerLoad } from './$types';
import { listBonusStages } from '#lib/server/auth';
import { BONUS } from '#lib/config';
import { db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals }) => {
	const db = getDb();
	const rows = await listBonusStages(db, locals.user!.id);
	const unlocked = rows.filter((r) => r.status === 'UNLOCKED');

	return {
		stages: BONUS.stages.map((definition) => {
			const row = rows.find((r) => r.stage === definition.stage);
			return {
				...definition,
				status: row?.status ?? 'LOCKED',
				kind: row?.kind ?? 'CASH',
				unlockedAt: row?.unlockedAt ?? null
			};
		}),
		unlockedTotal: unlocked.reduce((sum, r) => sum + r.amount, 0),
		total: BONUS.total,
		activeDays: locals.user!.activeDays
	};
};
