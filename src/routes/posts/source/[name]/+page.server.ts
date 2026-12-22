import { handleGetPostsWithSourceTitle } from '#lib/server/controllers/posts/index.ts';
import type { TPostPaginationData } from '#lib/shared/types/posts.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	return (await handleGetPostsWithSourceTitle(event, 'page-server-load')) as TPostPaginationData;
};
