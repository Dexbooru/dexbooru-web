import { findPostById, updatePost } from '../../db/actions/post';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import { deleteBatchFromBucket } from '../../aws/actions/s3';
import { AWS_POST_PICTURE_BUCKET_NAME } from '../../constants/aws';
import { getApplicationConfiguration } from '#lib/server/applicationConfiguration/index.ts';
import { getMediaGroupId } from '#lib/shared/helpers/media.ts';
import { base64ToFile } from '../../helpers/images';
import { invalidateCacheRemotely } from '../../helpers/sessions';
import { getCacheKeyForIndividualPost } from '../cache-strategies/posts';
import { PostUpdateSchema } from '../request-schemas/posts';
import logger from '../../logging/logger';
import type { RequestEvent } from '@sveltejs/kit';
import { uploadPostImages } from './helpers';

export const handleUpdatePost = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'api-route',
		PostUpdateSchema,
		async (data) => {
			const { postId } = data.pathParams;
			const { description, newPostImagesContent = [], deletionPostImageUrls = [] } = data.body;
			const user = event.locals.user;
			const { maximumImagesPerPost } = await getApplicationConfiguration();

			const cacheKey = getCacheKeyForIndividualPost(postId);

			try {
				const currentPost = await findPostById(postId, {
					id: true,
					authorId: true,
					description: true,
					isNsfw: true,
					imageUrls: true,
					imageWidths: true,
					imageHeights: true,
					videoUrls: true,
				});
				if (!currentPost) {
					return createErrorResponse(
						'api-route',
						404,
						`A post with the id: ${postId} does not exist`,
					);
				}

				if (user.id !== currentPost.authorId) {
					return createErrorResponse(
						'api-route',
						403,
						`The currently authenticated user id does not match the post's author id: ${currentPost.authorId}`,
					);
				}

				const ownedImageUrls = new Set(currentPost.imageUrls);
				if (deletionPostImageUrls.some((url) => !ownedImageUrls.has(url))) {
					return createErrorResponse(
						'api-route',
						400,
						'At least one of the images marked for deletion does not belong to this post',
					);
				}

				let totalImagesInPost = currentPost.imageUrls.length;
				let {
					imageUrls: finalPostImageUrls,
					imageHeights: finalPostImageHeights,
					imageWidths: finalPostImageWidths,
				} = currentPost;
				let finalPostVideoUrls = currentPost.videoUrls ?? [];

				if (deletionPostImageUrls.length > 0) {
					const deletionResponses = await deleteBatchFromBucket(
						AWS_POST_PICTURE_BUCKET_NAME,
						deletionPostImageUrls,
					);
					const successfullyDeleted = deletionPostImageUrls.filter(
						(_, index) => deletionResponses[index]?.$metadata.httpStatusCode === 204,
					);

					const deletionSet = new Set(successfullyDeleted);
					const isRetained = (_: unknown, index: number) =>
						!deletionSet.has(currentPost.imageUrls[index] ?? '');
					finalPostImageUrls = finalPostImageUrls.filter(isRetained);
					finalPostImageHeights = finalPostImageHeights.filter(isRetained);
					finalPostImageWidths = finalPostImageWidths.filter(isRetained);

					const remainingGroupIds = new Set(finalPostImageUrls.map(getMediaGroupId));
					const orphanedVideoUrls = finalPostVideoUrls.filter(
						(videoUrl) => !remainingGroupIds.has(getMediaGroupId(videoUrl)),
					);
					if (orphanedVideoUrls.length > 0) {
						await deleteBatchFromBucket(AWS_POST_PICTURE_BUCKET_NAME, orphanedVideoUrls);
						finalPostVideoUrls = finalPostVideoUrls.filter(
							(videoUrl) => !orphanedVideoUrls.includes(videoUrl),
						);
					}

					totalImagesInPost = finalPostImageUrls.length;
				}

				if (newPostImagesContent.length > 0) {
					if (totalImagesInPost + newPostImagesContent.length > maximumImagesPerPost) {
						return createErrorResponse(
							'api-route',
							400,
							`The total number of images in the post exceeds the maximum allowed size of ${maximumImagesPerPost}`,
						);
					}

					const postImageFiles = newPostImagesContent.map((base64String, index) =>
						base64ToFile(base64String, `${currentPost.id}-${index}.webp`),
					);
					const { postImageUrls, postImageHeights, postImageWidths } = await uploadPostImages(
						postImageFiles,
						currentPost.isNsfw,
					);

					finalPostImageUrls = [...finalPostImageUrls, ...postImageUrls];
					finalPostImageHeights = [...finalPostImageHeights, ...postImageHeights];
					finalPostImageWidths = [...finalPostImageWidths, ...postImageWidths];
				}

				if (
					description !== currentPost.description ||
					finalPostImageUrls !== currentPost.imageUrls
				) {
					const updatedPost = await updatePost(postId, {
						description,
						imageUrls: finalPostImageUrls,
						imageHeights: finalPostImageHeights,
						imageWidths: finalPostImageWidths,
						videoUrls: finalPostVideoUrls,
					});
					return createSuccessResponse(
						'api-route',
						`Successfully updated the post with id: ${postId}`,
						updatedPost,
					);
				}

				invalidateCacheRemotely(cacheKey);

				return createSuccessResponse(
					'api-route',
					`No changes were made to the post with id: ${postId}`,
					currentPost,
				);
			} catch (error) {
				logger.error(error);

				return createErrorResponse(
					'api-route',
					500,
					'An unexpected error occurred while trying to update the post',
				);
			}
		},
		true,
	);
};
