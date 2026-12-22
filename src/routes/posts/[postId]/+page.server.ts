import { handleGetPost } from '#lib/server/controllers/posts/index.ts';
import type { TPost } from '#lib/shared/types/posts.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	return (await handleGetPost(event, 'page-server-load')) as {
		post: TPost;
		similarPosts: TPost[];
		similarities: Record<string, number>;
		uploadedSuccessfully: boolean;
		hasLikedPost: boolean;
	};
};
