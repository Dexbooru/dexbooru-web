import { handleGetPostSources } from '#lib/server/controllers/postSources/index.ts';
import type { RequestEvent, RequestHandler } from '@sveltejs/kit';

export const GET = async (event: RequestEvent) => {
	return (await handleGetPostSources(event)) as ReturnType<RequestHandler>;
};
