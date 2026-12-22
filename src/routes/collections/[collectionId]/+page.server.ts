import { handleGetCollection } from '#lib/server/controllers/collections/index.ts';
import type { TPostCollection } from '#lib/shared/types/collections.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const collection = (await handleGetCollection(event, 'page-server-load')) as TPostCollection;
	return {
		collection,
	};
};
