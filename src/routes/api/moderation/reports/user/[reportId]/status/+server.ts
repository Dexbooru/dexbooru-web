import { handleUpdateUserReportStatus } from '#lib/server/controllers/userReports/index.ts';
import type { RequestHandler } from '@sveltejs/kit';

export const PATCH: RequestHandler = async (event) => {
	return (await handleUpdateUserReportStatus(event)) as ReturnType<RequestHandler>;
};
