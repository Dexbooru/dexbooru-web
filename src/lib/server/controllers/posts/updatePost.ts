import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { Prisma } from '#generated/prisma/client.ts';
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

const isRecordNotFoundError = (error: unknown) =>
	error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025';

const deletePostMedia = async (postId: string, mediaUrls: string[]) => {
	if (mediaUrls.length === 0) return;
	try {
		await deleteBatchFromBucket(AWS_POST_PICTURE_BUCKET_NAME, mediaUrls);
	} catch (error) {
		logger.error('Failed to delete post media from storage', { postId, mediaUrls, error });
	}
};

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
						HttpStatus.NotFound,
						`A post with the id: ${postId} does not exist`,
					);
				}

				if (user.id !== currentPost.authorId) {
					return createErrorResponse(
						'api-route',
						HttpStatus.Forbidden,
						`The currently authenticated user id does not match the post's author id: ${currentPost.authorId}`,
					);
				}

				const ownedImageUrls = new Set(currentPost.imageUrls);
				if (deletionPostImageUrls.some((url) => !ownedImageUrls.has(url))) {
					return createErrorResponse(
						'api-route',
						HttpStatus.BadRequest,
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

				let removedMediaUrls: string[] = [];
				let addedImageUrls: string[] = [];

				if (deletionPostImageUrls.length > 0) {
					const deletionSet = new Set(deletionPostImageUrls);
					const isRetained = (_: unknown, index: number) =>
						!deletionSet.has(currentPost.imageUrls[index] ?? '');
					finalPostImageUrls = finalPostImageUrls.filter(isRetained);
					finalPostImageHeights = finalPostImageHeights.filter(isRetained);
					finalPostImageWidths = finalPostImageWidths.filter(isRetained);

					const remainingGroupIds = new Set(finalPostImageUrls.map(getMediaGroupId));
					const hasPoster = (videoUrl: string) => remainingGroupIds.has(getMediaGroupId(videoUrl));
					removedMediaUrls = [
						...deletionSet,
						...finalPostVideoUrls.filter((videoUrl) => !hasPoster(videoUrl)),
					];
					finalPostVideoUrls = finalPostVideoUrls.filter(hasPoster);

					totalImagesInPost = finalPostImageUrls.length;
				}

				if (newPostImagesContent.length > 0) {
					if (totalImagesInPost + newPostImagesContent.length > maximumImagesPerPost) {
						return createErrorResponse(
							'api-route',
							HttpStatus.BadRequest,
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

					addedImageUrls = postImageUrls;
					finalPostImageUrls = [...finalPostImageUrls, ...postImageUrls];
					finalPostImageHeights = [...finalPostImageHeights, ...postImageHeights];
					finalPostImageWidths = [...finalPostImageWidths, ...postImageWidths];
				}

				if (
					description !== currentPost.description ||
					finalPostImageUrls !== currentPost.imageUrls
				) {
					let updatedPost;
					try {
						updatedPost = await updatePost(
							postId,
							{
								description,
								imageUrls: finalPostImageUrls,
								imageHeights: finalPostImageHeights,
								imageWidths: finalPostImageWidths,
								videoUrls: finalPostVideoUrls,
							},
							currentPost.imageUrls,
						);
					} catch (error) {
						await deletePostMedia(postId, addedImageUrls);
						if (isRecordNotFoundError(error)) {
							return createErrorResponse(
								'api-route',
								HttpStatus.Conflict,
								'This post was changed while you were editing it. Please reload it and try again.',
							);
						}
						throw error;
					}
					await deletePostMedia(postId, removedMediaUrls);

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
					HttpStatus.InternalServerError,
					'An unexpected error occurred while trying to update the post',
				);
			}
		},
		true,
	);
};
