import type { LayoutServerLoad } from './$types';
import { getAccount } from '#lib/server/auth';
import { bindingsAvailable, db as getDb } from '#lib/server/bindings';

export const load: LayoutServerLoad = async ({ locals }) => {
	const ready = bindingsAvailable();
	const account = locals.user && ready ? await getAccount(getDb(), locals.user.id) : null;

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
		bindingsReady: ready
	};
};
