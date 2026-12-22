import { handleGetComment } from '#lib/server/controllers/comments/index.ts';
import type { TComment } from '#lib/shared/types/comments.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	return (await handleGetComment(event, 'page-server-load')) as {
		comment: { id: string; postId: string; post: { id: string; description: string } };
		thread: TComment[];
	};
};
