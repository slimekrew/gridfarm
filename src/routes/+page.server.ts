import type { PageServerLoad } from './$types';
import { TIERS, WITHDRAW, SIGNUP_BONUS, REFERRAL, multipleOf, commissionFor } from '#lib/config';

export const load: PageServerLoad = async ({ locals }) => {
	return {
		tiers: TIERS.map((t) => ({
			...t,
			multiple: Number(multipleOf(t).toFixed(1)),
			total: t.daily * t.days,
			commission: commissionFor(t)
		})),
		withdraw: WITHDRAW,
		bonus: SIGNUP_BONUS,
		referral: REFERRAL.percentLabel,
		signedIn: Boolean(locals.user)
	};
};
