import type { PageServerLoad } from './$types';
import { referralStats } from '#lib/server/engine';
import { REFERRAL, commissionFor, TIERS } from '#lib/config';
import { db as getDb } from '#lib/server/bindings';

export const load: PageServerLoad = async ({ locals, url }) => {
	const db = getDb();
	const stats = await referralStats(db, locals.user!.id);

	return {
		code: locals.user!.referralCode,
		stats,
		percent: REFERRAL.percentLabel,
		origin: url.origin,
		ladder: TIERS.map((t) => ({
			id: t.id,
			name: t.name,
			price: t.price,
			commission: commissionFor(t)
		}))
	};
};
