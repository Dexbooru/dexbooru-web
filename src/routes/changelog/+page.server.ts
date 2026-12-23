import { handleGetChangelogPage } from '#lib/server/controllers/changelog/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	return await handleGetChangelogPage(event, 'page-server-load');
};
