import { handleGetAnalytics } from '#lib/server/controllers/analytics/index.ts';

export const load = async (event) => {
	return await handleGetAnalytics(event, 'page-server-load');
};
