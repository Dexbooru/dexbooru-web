import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { getApplicationConfiguration } from '#lib/server/applicationConfiguration/index.ts';
import type { RequestEvent } from '@sveltejs/kit';
import { PUBLIC_COMMENT_SELECTORS } from '../../constants/comments';
import { findPaginatedCommentsByPostId } from '../../db/actions/comment';
import { findPostById } from '../../db/actions/post';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import logger from '../../logging/logger';
import { GetPostCommentsSchema } from '../request-schemas/comments';

export const handleGetPostComments = async (event: RequestEvent) => {
	return await validateAndHandleRequest(event, 'api-route', GetPostCommentsSchema, async (data) => {
		const postId = data.pathParams.postId;
		const parentCommentId = data.urlSearchParams.parentCommentId;
		const pageNumber = data.urlSearchParams.pageNumber;
		const { maximumCommentsPerPage } = await getApplicationConfiguration();

		try {
			const post = await findPostById(postId, { id: true });
			if (!post) {
				return createErrorResponse(
					'api-route',
					HttpStatus.NotFound,
					`A post with the id: ${postId} does not exist`,
				);
			}

			const comments = await findPaginatedCommentsByPostId(
				postId,
				parentCommentId === 'null' ? null : parentCommentId,
				pageNumber,
				maximumCommentsPerPage,
				PUBLIC_COMMENT_SELECTORS,
			);

			return createSuccessResponse('api-route', 'Comments fetched successfully', comments);
		} catch (error) {
			logger.error(error);

			return createErrorResponse(
				'api-route',
				HttpStatus.InternalServerError,
				'An unexpected error occurred while fetching the comments',
			);
		}
	});
};
