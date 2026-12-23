import { handleGetModerationDashboard } from '#lib/server/controllers/moderation/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	await handleGetModerationDashboard(event);
	return {};
};
