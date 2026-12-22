import { handleCheckForDuplicatePosts } from '#lib/server/controllers/posts/index.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	return (await handleCheckForDuplicatePosts(event, 'api-route')) as Response;
};
