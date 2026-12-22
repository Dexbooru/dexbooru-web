import { handleGetPostsReportsGeneral } from '#lib/server/controllers/postReports/index.ts';
import type { RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async (request) => {
	return (await handleGetPostsReportsGeneral(request)) as ReturnType<RequestHandler>;
};
