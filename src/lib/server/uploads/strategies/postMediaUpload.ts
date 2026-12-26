import { deleteObjectsByKeys, uploadBatchToBucket, uploadToBucket } from '../../aws/actions/s3';
import { AWS_POST_PICTURE_BUCKET_NAME } from '../../constants/aws';
import { flattenImageBuffers } from '../../helpers/images';
import { settleAll } from '../../helpers/promises';
import logger from '../../logging/logger';
import type { TMediaUploadStrategy } from './types';

export const postMediaUploadStrategy: TMediaUploadStrategy = {
	resourceType: 'posts',
	transformPreset: 'post',
	destinationBucket: AWS_POST_PICTURE_BUCKET_NAME,
	objectSource: 'posts',
	emitProgress: true,
	uploadFinals: async (transformed) => {
		const { fileObjectIds, fileBuffers, imageWidths, imageHeights, videoObjects } =
			flattenImageBuffers(transformed);
		const finalObjectKeys = [...fileObjectIds, ...videoObjects.map(({ objectId }) => objectId)].map(
			(objectId) => `posts/${objectId}`,
		);

		try {
			const imageUrls = await uploadBatchToBucket(
				AWS_POST_PICTURE_BUCKET_NAME,
				'posts',
				fileBuffers,
				'webp',
				fileObjectIds,
			);
			const videoUrls = await settleAll(
				videoObjects.map(({ buffer, objectId }) =>
					uploadToBucket(AWS_POST_PICTURE_BUCKET_NAME, 'posts', buffer, 'video/mp4', objectId),
				),
			);
			return { imageUrls, imageWidths, imageHeights, videoUrls, finalObjectKeys };
		} catch (error) {
			await deleteObjectsByKeys(AWS_POST_PICTURE_BUCKET_NAME, finalObjectKeys).catch(
				(cleanupError) => {
					logger.error('Failed to clean up a partial post media upload', { error: cleanupError });
				},
			);
			throw error;
		}
	},
	toCompletionResult: ({ imageUrls, imageWidths, imageHeights, imageHashes, videoUrls }) => ({
		imageUrls,
		imageWidths,
		imageHeights,
		imageHashes,
		videoUrls,
	}),
};
