import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { findPostById, deletePostById } from '../../db/actions/post';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import { deleteBatchFromBucket } from '../../aws/actions/s3';
import { AWS_POST_PICTURE_BUCKET_NAME } from '../../constants/aws';
import {
	getRemoteAssociatedKeys,
	invalidateCacheRemotely,
	invalidateMultipleCachesRemotely,
} from '../../helpers/sessions';
import {
	getCacheKeyForIndividualPost,
	getCacheKeyForIndividualPostKeys,
} from '../cache-strategies/posts';
import { DeletePostSchema } from '../request-schemas/posts';
import logger from '../../logging/logger';
import { isModerationRole } from '#lib/shared/helpers/auth/role.ts';
import type { RequestEvent } from '@sveltejs/kit';

export const handleDeletePost = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'api-route',
		DeletePostSchema,
		async (data) => {
			const postId = data.pathParams.postId;
			const cacheKey = getCacheKeyForIndividualPost(postId);
			const associatedCacheKey = getCacheKeyForIndividualPostKeys(postId);

			try {
				const post = await findPostById(postId, {
					id: true,
					imageUrls: true,
					videoUrls: true,
					author: {
						select: {
							id: true,
						},
					},
				});
				if (!post) {
					return createErrorResponse(
						'api-route',
						HttpStatus.NotFound,
						`A post with the following id: ${postId} does not exist`,
					);
				}

				const isAuthor = event.locals.user.id === post.author?.id;
				const isModerator = isModerationRole(event.locals.user.role);
				if (!isAuthor && !isModerator) {
					return createErrorResponse(
						'api-route',
						HttpStatus.Forbidden,
						'You are not authorized to delete this post, as you are not the author or a moderator',
					);
				}

				const mediaUrls = [...post.imageUrls, ...(post.videoUrls ?? [])];
				if (mediaUrls.length > 0) {
					await deleteBatchFromBucket(AWS_POST_PICTURE_BUCKET_NAME, mediaUrls);
				}
				await deletePostById(postId);

				invalidateCacheRemotely(cacheKey);

				const associatedCacheKeys = await getRemoteAssociatedKeys(associatedCacheKey);
				invalidateMultipleCachesRemotely(associatedCacheKeys);

				invalidateCacheRemotely(associatedCacheKey);

				return createSuccessResponse(
					'api-route',
					`A post with the id: ${postId} and its corresponding comments and images were deleted successfully!`,
					post,
				);
			} catch (error) {
				logger.error(error);

				return createErrorResponse(
					'api-route',
					HttpStatus.InternalServerError,
					'An error occurred while deleting the post',
				);
			}
		},
		true,
	);
};
