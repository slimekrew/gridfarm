import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { getAffiliateAccount } from '#lib/server/affiliates';
import { db as getDb } from '../../lib/server/bindings';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.affiliate) redirect(303, '/login');
	const account = await getAffiliateAccount(getDb(), locals.affiliate.id);
	return { affiliate: locals.affiliate, account };
};
