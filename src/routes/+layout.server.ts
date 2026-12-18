import type { LayoutServerLoad } from './$types';
import { bindingsAvailable } from '#lib/server/bindings';
import { redactPhone } from '#lib/format';

/**
 * Root load stays deliberately thin. The authenticated shell loads the money
 * snapshot; the marketing page only needs to know whether someone is signed in.
 * Keeping this cheap is what makes a tab switch feel instant.
 */
export const load: LayoutServerLoad = async ({ locals }) => {
	return {
		user: locals.user
			? {
					id: locals.user.id,
					email: locals.user.email,
					phone: redactPhone(locals.user.phone),
					isAdmin: locals.user.isAdmin,
					activeDays: locals.user.activeDays
				}
			: null,
		bindingsReady: bindingsAvailable(),
		signedIn: Boolean(locals.user)
	};
};
