import { handleGetPostCollections } from '#lib/server/controllers/collections/index.ts';
import type { TCollectionPaginationData } from '#lib/shared/types/collections.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	return (await handleGetPostCollections(event, 'page-server-load')) as TCollectionPaginationData;
};
