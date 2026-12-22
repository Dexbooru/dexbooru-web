import { handleGetSelfData } from '#lib/server/controllers/users/index.ts';
import type { RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async (request) => {
	return (await handleGetSelfData(request)) as ReturnType<RequestHandler>;
};
