import type { PageServerLoad } from './$types';
import { TIERS, WITHDRAW, multipleOf, breakEvenDays } from '#lib/config';

export const load: PageServerLoad = async ({ locals }) => {
	return {
		tiers: TIERS.map((t) => ({
			...t,
			multiple: Number(multipleOf(t).toFixed(1)),
			breakEven: Number(breakEvenDays(t).toFixed(1))
		})),
		withdraw: WITHDRAW,
		signedIn: Boolean(locals.user)
	};
};
