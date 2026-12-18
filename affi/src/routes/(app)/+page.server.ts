import type { PageServerLoad } from './$types';
import {
	affiliateSalesSummary,
	getAffiliateAccount,
	listAffiliateSales
} from '#lib/server/affiliates';
import { AFFILIATE, TIERS, affiliateCommissionFor } from '#lib/config';
import { appUrl, db as getDb } from '../../lib/server/bindings';

export const load: PageServerLoad = async ({ locals }) => {
	const db = getDb();
	const affiliate = locals.affiliate!;
	const [account, summary, sales] = await Promise.all([
		getAffiliateAccount(db, affiliate.id),
		affiliateSalesSummary(db, affiliate.id),
		listAffiliateSales(db, affiliate.id, 8)
	]);

	return {
		account,
		summary,
		sales,
		code: affiliate.referralCode,
		origin: appUrl(),
		percent: AFFILIATE.percentLabel,
		rate: AFFILIATE.rate,
		ladder: TIERS.map((t) => ({
			id: t.id,
			name: t.name,
			tagline: t.tagline,
			price: t.price,
			daily: t.daily,
			days: t.days,
			commission: affiliateCommissionFor(t)
		}))
	};
};
