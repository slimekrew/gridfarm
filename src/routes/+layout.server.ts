import type { LayoutServerLoad } from './$types';
import { getAccount } from '$lib/server/auth';

export const load: LayoutServerLoad = async ({ locals, platform }) => {
	const db = platform?.env?.DB;
	const account = locals.user && db ? await getAccount(db, locals.user.id) : null;

	return {
		user: locals.user
			? {
					id: locals.user.id,
					email: locals.user.email,
					phone: locals.user.phone,
					isAdmin: locals.user.isAdmin,
					activeDays: locals.user.activeDays
				}
			: null,
		account,
		bindingsReady: Boolean(db)
	};
};
