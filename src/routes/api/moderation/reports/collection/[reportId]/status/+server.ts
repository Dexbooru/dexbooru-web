import { handleUpdatePostCollectionReportStatus } from '#lib/server/controllers/collectionReports/index.ts';
import type { RequestHandler } from '@sveltejs/kit';

export const PATCH: RequestHandler = async (event) => {
	return (await handleUpdatePostCollectionReportStatus(event)) as ReturnType<RequestHandler>;
};
