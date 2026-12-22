import { handleGetPosts } from '#lib/server/controllers/posts/index.ts';
import type { TPostPaginationData } from '#lib/shared/types/posts.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	return (await handleGetPosts(event, 'page-server-load', 'uploaded')) as TPostPaginationData;
};
