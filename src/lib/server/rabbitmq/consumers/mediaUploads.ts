import { ConsumerStatus, type AsyncMessage } from 'rabbitmq-client';
import { getApplicationConfiguration } from '#lib/server/applicationConfiguration/index.ts';
import { isVideoContentType } from '#lib/shared/helpers/media.ts';
import {
	deleteBatchFromBucket,
	deleteObjectsByKeys,
	deleteTempArtifactsByUploadId,
	downloadObjectBuffer,
} from '../../aws/actions/s3';
import { AWS_UPLOAD_ARTIFACTS_BUCKET_NAME } from '../../constants/aws';
import {
	MEDIA_UPLOADS_QUEUE,
	MEDIA_UPLOADS_ROUTING_KEY,
	UPLOAD_EVENTS_EXCHANGE,
	VIDEO_UPLOADS_QUEUE,
	VIDEO_UPLOADS_ROUTING_KEY,
} from '../../constants/rabbitmq';
import {
	MEDIA_REJECTED_ERROR_CODE,
	USER_SAFE_UPLOAD_FAILURE_MESSAGE,
} from '../../constants/upload';
import {
	emitUploadCompleted,
	emitUploadFailure,
	emitUploadProgress,
} from '../../events/uploadStatus';
import { processVideo } from '../../helpers/videos';
import logger from '../../logging/logger';
import { runWithLogContext } from '../../logging/requestContext';
import type { TImageData } from '../../types/images';
import type { TMediaUploadJob } from '../../types/upload';
import { claimUploadResult, isUploadAttemptExpired } from '../../uploads/attemptLedger';
import { getMediaUploadStrategy } from '../../uploads/strategies';
import { leaveUploadQueue } from '../../uploads/uploadQueueLedger';
import { imageTransformPool } from '../../workers/imageTransformPool';
import { BaseConsumer } from '../baseConsumer';

const isMediaUploadJob = (value: unknown): value is TMediaUploadJob => {
	if (!value || typeof value !== 'object') return false;
	const job = value as TMediaUploadJob;
	return (
		typeof job.uploadId === 'string' &&
		typeof job.attemptId === 'string' &&
		typeof job.resourceType === 'string' &&
		typeof job.isNsfw === 'boolean' &&
		Array.isArray(job.images)
	);
};

export class MediaUploadsConsumer extends BaseConsumer {
	constructor(queue: string = MEDIA_UPLOADS_QUEUE, routingKey: string = MEDIA_UPLOADS_ROUTING_KEY) {
		super({
			exchange: UPLOAD_EVENTS_EXCHANGE,
			routingKey,
			queue,
			prefetchCount: 1,
			concurrency: 1,
			requeue: false,
		});
	}

	protected async handleMessage(msg: AsyncMessage): Promise<ConsumerStatus | void> {
		const body = msg.body;
		let job: unknown = body;
		if (Buffer.isBuffer(body)) {
			job = JSON.parse(body.toString('utf8'));
		} else if (typeof body === 'string') {
			job = JSON.parse(body);
		}

		if (!isMediaUploadJob(job)) {
			logger.error('Invalid media upload job payload', { body });
			return ConsumerStatus.DROP;
		}

		return await runWithLogContext({ id: job.requestId ?? job.uploadId }, () =>
			this.processJob(job),
		);
	}

	private async processJob(job: TMediaUploadJob): Promise<ConsumerStatus> {
		const strategy = getMediaUploadStrategy(job.resourceType);
		if (!strategy) {
			logger.error('Unknown media upload resource type', {
				uploadId: job.uploadId,
				resourceType: job.resourceType,
			});
			await emitUploadFailure(
				job.uploadId,
				USER_SAFE_UPLOAD_FAILURE_MESSAGE,
				'UNKNOWN_RESOURCE',
				job.attemptId,
			);
			return ConsumerStatus.DROP;
		}

		const { uploadId, attemptId, isNsfw, images, resourceType } = job;
		let finalImageUrls: string[] = [];
		let finalObjectKeys: string[] = [];

		try {
			logger.info('Media upload job received', {
				uploadId,
				resourceType,
				imageCount: images.length,
				isNsfw,
			});

			await leaveUploadQueue(uploadId);
			if (await isUploadAttemptExpired(attemptId)) {
				throw new Error('The upload request expired before processing started');
			}

			if (strategy.emitProgress) {
				await emitUploadProgress(uploadId, 'Processing files...');
			}

			const configuration = await getApplicationConfiguration();
			const transformed: TImageData[] = [];
			const rawHashes: string[] = [];

			for (const image of images.sort((a, b) => a.index - b.index)) {
				logger.info('Downloading temp upload artifact', {
					uploadId,
					resourceType,
					index: image.index,
					tempObjectKey: image.tempObjectKey,
				});
				const rawBuffer = await downloadObjectBuffer(
					AWS_UPLOAD_ARTIFACTS_BUCKET_NAME,
					image.tempObjectKey,
				);
				rawHashes.push(image.sha256);

				let imageBuffer = rawBuffer;
				let video: TImageData['video'];
				if (isVideoContentType(image.contentType)) {
					if (strategy.emitProgress) {
						await emitUploadProgress(uploadId, 'Compressing video...');
					}
					const processed = await processVideo(rawBuffer, {
						compressionQuality: configuration.videoCompressionQuality,
						maximumDurationSeconds: configuration.maximumVideoDurationSeconds,
					});
					imageBuffer = processed.poster;
					video = processed.video;
					logger.info('Compressed video', {
						uploadId,
						index: image.index,
						originalBytes: rawBuffer.byteLength,
						compressedBytes: video.byteLength,
					});
				}

				logger.info('Transforming image in worker thread', {
					uploadId,
					resourceType,
					preset: strategy.transformPreset,
					index: image.index,
				});
				const imageData = await imageTransformPool.transform(
					imageBuffer,
					isNsfw,
					strategy.transformPreset,
					configuration.imageCompressionQuality,
				);
				transformed.push(video ? { ...imageData, video } : imageData);
			}

			if (strategy.emitProgress) {
				await emitUploadProgress(uploadId, 'Uploading files to server...');
			}

			const uploaded = await strategy.uploadFinals(transformed);
			finalImageUrls = [...uploaded.imageUrls, ...(uploaded.videoUrls ?? [])];
			finalObjectKeys = uploaded.finalObjectKeys;

			const result = strategy.toCompletionResult({
				imageUrls: uploaded.imageUrls,
				imageWidths: uploaded.imageWidths,
				imageHeights: uploaded.imageHeights,
				imageHashes: rawHashes,
				videoUrls: uploaded.videoUrls,
			});
			if (!(await claimUploadResult(attemptId, result))) {
				throw new Error('The upload request expired before processing finished');
			}
			await emitUploadCompleted(uploadId, attemptId, result);

			logger.info('Media upload job completed', {
				uploadId,
				resourceType,
				finalUrlCount: finalImageUrls.length,
			});
			return ConsumerStatus.ACK;
		} catch (error) {
			logger.error('Media upload job failed', {
				uploadId,
				resourceType,
				stage: 'consume',
				error,
			});

			if (finalImageUrls.length > 0) {
				try {
					await deleteBatchFromBucket(strategy.destinationBucket, finalImageUrls);
				} catch (cleanupError) {
					logger.error('Failed to rollback final media images after job failure', {
						uploadId,
						resourceType,
						error: cleanupError,
					});
				}
			} else if (finalObjectKeys.length > 0) {
				try {
					await deleteObjectsByKeys(strategy.destinationBucket, finalObjectKeys);
				} catch (cleanupError) {
					logger.error('Failed to rollback final object keys after job failure', {
						uploadId,
						resourceType,
						error: cleanupError,
					});
				}
			}

			await deleteTempArtifactsByUploadId(resourceType, attemptId);
			if (error instanceof Error && error.cause === MEDIA_REJECTED_ERROR_CODE) {
				await emitUploadFailure(uploadId, error.message, MEDIA_REJECTED_ERROR_CODE, attemptId);
			} else {
				await emitUploadFailure(
					uploadId,
					USER_SAFE_UPLOAD_FAILURE_MESSAGE,
					'TRANSFORM_FAILED',
					attemptId,
				);
			}
			return ConsumerStatus.DROP;
		}
	}
}

let mediaUploadsConsumers: MediaUploadsConsumer[] = [];

export const startMediaUploadsConsumer = () => {
	if (mediaUploadsConsumers.length > 0) return;
	mediaUploadsConsumers = [
		new MediaUploadsConsumer(),
		new MediaUploadsConsumer(VIDEO_UPLOADS_QUEUE, VIDEO_UPLOADS_ROUTING_KEY),
	];
	mediaUploadsConsumers.forEach((consumer) => consumer.start());
};

export const stopMediaUploadsConsumer = async () => {
	await Promise.all(mediaUploadsConsumers.map((consumer) => consumer.close()));
	mediaUploadsConsumers = [];
};
