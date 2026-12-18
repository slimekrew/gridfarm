import type { PageServerLoad } from './$types';
import {
	affiliateSalesSummary,
	listAffiliateSales
} from '#lib/server/affiliates';
import { db as getDb } from '../../../lib/server/bindings';

export const load: PageServerLoad = async ({ locals }) => {
	const db = getDb();
	const affiliate = locals.affiliate!;
	const [summary, sales] = await Promise.all([
		affiliateSalesSummary(db, affiliate.id),
		listAffiliateSales(db, affiliate.id, 200)
	]);
	return { summary, sales };
};
