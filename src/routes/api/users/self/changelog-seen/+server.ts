import { handleMarkChangelogSeen } from '#lib/server/controllers/changelog/index.ts';
import type { RequestHandler } from '@sveltejs/kit';

export const POST: RequestHandler = async (request) => {
	return (await handleMarkChangelogSeen(request)) as ReturnType<RequestHandler>;
};
