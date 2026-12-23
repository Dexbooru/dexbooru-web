import { handleGetAuthenticatedUserComments } from '#lib/server/controllers/comments/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	return await handleGetAuthenticatedUserComments(event, 'page-server-load');
};
