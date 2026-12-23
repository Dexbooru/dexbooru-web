import { handleGetUserCollections } from '#lib/server/controllers/collections/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	return await handleGetUserCollections(event, 'page-server-load');
};
