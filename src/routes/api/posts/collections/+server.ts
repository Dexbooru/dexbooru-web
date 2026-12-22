import { handleUpdateCollectionsPosts } from '#lib/server/controllers/collections/index.ts';
import type { RequestHandler } from '@sveltejs/kit';

export const PATCH: RequestHandler = async (request) => {
	return (await handleUpdateCollectionsPosts(request)) as ReturnType<RequestHandler>;
};
