import { handleGetSourceSuggestions } from '#lib/server/controllers/posts/index.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	return (await handleGetSourceSuggestions(event, 'api-route')) as Response;
};
