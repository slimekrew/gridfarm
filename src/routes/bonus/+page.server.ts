import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** The staged bonus page is gone. Old links land on invites instead. */
export const load: PageServerLoad = async () => {
	redirect(308, '/invite');
};
