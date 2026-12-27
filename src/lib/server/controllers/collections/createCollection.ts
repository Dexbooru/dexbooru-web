import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { isRedirect, type RequestEvent } from '@sveltejs/kit';
import { deleteBatchFromBucket } from '../../aws/actions/s3';
import { AWS_COLLECTION_PICTURE_BUCKET_NAME } from '../../constants/aws';
import { createCollection, deleteCollectionById } from '../../db/actions/collection';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import { invalidateCacheRemotely } from '../../helpers/sessions';
import logger from '../../logging/logger';
import type { TControllerHandlerVariant } from '../../types/controllers';
import { processMediaUpload } from '../../uploads/processMediaUpload';
import { getCacheKeyForGeneralCollectionPagination } from '../cache-strategies/collections';
import { CreateCollectionSchema } from '../request-schemas/collections';
import { createCollectionFormErrorData } from './helpers';

export const handleCreateCollection = async (
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
) => {
	return await validateAndHandleRequest(
		event,
		handlerType,
		CreateCollectionSchema,
		async (data) => {
			const { title, description, collectionThumbnail, isNsfw } = data.form;
			const errorData = {
				title,
				description,
				isNsfw,
			};

			let finalThumbnailImageUrls: string[] = [];
			let finalCollectionId: string | null = null;

			try {
				let thumbnailImageUrls: string[] = [];
				if (collectionThumbnail !== null) {
					const processed = await processMediaUpload({
						resourceType: 'collections',
						files: [collectionThumbnail],
						isNsfw,
						emitProgress: false,
					});
					thumbnailImageUrls = processed.imageUrls;
					finalThumbnailImageUrls = thumbnailImageUrls;
				}

				const newCollection = await createCollection({
					title,
					description,
					thumbnailImageUrls,
					isNsfw,
					authorId: event.locals.user.id,
				});
				finalCollectionId = newCollection.id;

				const cacheKey = getCacheKeyForGeneralCollectionPagination('createdAt', false, 0);
				invalidateCacheRemotely(cacheKey);

				return createSuccessResponse(
					handlerType,
					'Collection created successfully',
					{ newCollection },
					HttpStatus.Created,
				);
			} catch (error) {
				if (isRedirect(error)) throw error;

				logger.error(error);

				if (finalThumbnailImageUrls.length > 0) {
					deleteBatchFromBucket(AWS_COLLECTION_PICTURE_BUCKET_NAME, finalThumbnailImageUrls).catch(
						(err) => logger.error('Failed to delete collection thumbnails during rollback', err),
					);
				}

				if (finalCollectionId) {
					deleteCollectionById(finalCollectionId, event.locals.user.id).catch((err) =>
						logger.error('Failed to delete collection during rollback', err),
					);
				}

				const message = 'An unexpected error occurred while creating the collection';
				return createErrorResponse(
					handlerType,
					HttpStatus.InternalServerError,
					message,
					createCollectionFormErrorData(errorData, message),
				);
			}
		},
		true,
	);
};
