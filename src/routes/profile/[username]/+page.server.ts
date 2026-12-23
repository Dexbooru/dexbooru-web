import { handleGetUser } from '#lib/server/controllers/users/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	return await handleGetUser(event, 'page-server-load');
};
