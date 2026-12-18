import type { LayoutServerLoad } from './$types';
import { bindingsAvailable, appUrl } from '../lib/server/bindings';

export const load: LayoutServerLoad = async ({ locals }) => {
	return {
		bindingsReady: bindingsAvailable(),
		appUrl: appUrl(),
		affiliate: locals.affiliate
	};
};
