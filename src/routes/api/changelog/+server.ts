import { handleGetChangelog } from '#lib/server/controllers/changelog/index.ts';
import type { RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async (request) => {
	return (await handleGetChangelog(request, 'api-route')) as ReturnType<RequestHandler>;
};
