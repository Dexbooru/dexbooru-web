import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { isModerationRole } from '#lib/shared/helpers/auth/role.ts';
import { updatePost } from '../../db/actions/post';
import { findUserById } from '../../db/actions/user';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import { invalidateCacheRemotely } from '../../helpers/sessions';
import logger from '../../logging/logger';
import { UpdatePostModerationStatusSchema } from '../request-schemas/moderation';
import { getCacheKeyForPendingPosts } from '../cache-strategies/moderation';
import type { RequestEvent } from '@sveltejs/kit';
import { getCacheKeyForIndividualPost } from '../cache-strategies/posts';

export const handleUpdatePostModerationStatus = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'api-route',
		UpdatePostModerationStatusSchema,
		async (data) => {
			const { postId } = data.pathParams;
			const { status } = data.body;

			try {
				const user = await findUserById(event.locals.user.id, { role: true });
				if (!user) {
					return createErrorResponse('api-route', HttpStatus.NotFound, 'This user does not exist.');
				}
				if (!isModerationRole(user.role)) {
					return createErrorResponse(
						'api-route',
						HttpStatus.Forbidden,
						'You do not have permission to update post moderation status.',
					);
				}
				if (status === 'PENDING' && user.role !== 'OWNER') {
					return createErrorResponse(
						'api-route',
						HttpStatus.Forbidden,
						'Only the site owner can set a post back to pending moderation.',
					);
				}

				const updatedPost = await updatePost(postId, {
					moderationStatus: status,
					updatedAt: new Date(),
				});

				invalidateCacheRemotely(getCacheKeyForPendingPosts(0));
				invalidateCacheRemotely(getCacheKeyForIndividualPost(postId));

				return createSuccessResponse('api-route', 'Post moderation status updated successfully', {
					updatedPost,
				});
			} catch (error) {
				logger.error(error);

				return createErrorResponse(
					'api-route',
					HttpStatus.InternalServerError,
					'An error occurred while updating post moderation status.',
				);
			}
		},
		true,
	);
};
