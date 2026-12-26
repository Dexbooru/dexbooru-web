import { ConsumerStatus, type AsyncMessage } from 'rabbitmq-client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockS3Actions } from '../../../../mocks/aws/s3';
import { mockUploadStatus } from '../../../../mocks/events/uploadStatus';
import { buildDefaultApplicationConfiguration } from '#lib/shared/applicationConfiguration/index.ts';
import { MEDIA_REJECTED_ERROR_CODE } from '#lib/server/constants/upload.ts';

const { claimUploadResult, isUploadAttemptExpired, processVideo, transform, uploadFinals } =
	vi.hoisted(() => ({
		claimUploadResult: vi.fn(),
		isUploadAttemptExpired: vi.fn(),
		processVideo: vi.fn(),
		transform: vi.fn(),
		uploadFinals: vi.fn(),
	}));

vi.mock('#lib/server/rabbitmq/client.ts', () => ({ default: null }));
vi.mock('#lib/server/helpers/videos.ts', () => ({ processVideo }));
vi.mock('#lib/server/workers/imageTransformPool.ts', () => ({ imageTransformPool: { transform } }));
vi.mock('#lib/server/uploads/attemptLedger.ts', () => ({
	claimUploadResult,
	isUploadAttemptExpired,
}));
vi.mock('#lib/server/uploads/uploadQueueLedger.ts', () => ({ leaveUploadQueue: vi.fn() }));
vi.mock('#lib/server/applicationConfiguration/index.ts', () => ({
	getApplicationConfiguration: vi.fn(async () => ({
		...buildDefaultApplicationConfiguration(),
		imageCompressionQuality: 80,
		videoCompressionQuality: 40,
		maximumVideoDurationSeconds: 12,
	})),
}));
vi.mock('#lib/server/uploads/strategies/index.ts', () => ({
	getMediaUploadStrategy: () => ({
		transformPreset: 'post',
		destinationBucket: 'posts',
		emitProgress: true,
		uploadFinals,
		toCompletionResult: (result: unknown) => result,
	}),
}));

import { getLogContext } from '#lib/server/logging/requestContext.ts';
import { MediaUploadsConsumer } from '#lib/server/rabbitmq/consumers/mediaUploads.ts';

class TestConsumer extends MediaUploadsConsumer {
	run(contentType: string, requestId?: string) {
		return this.handleMessage({
			body: {
				uploadId: 'u1',
				attemptId: 'a1',
				resourceType: 'posts',
				isNsfw: false,
				requestId,
				images: [{ index: 0, tempObjectKey: 'key', contentType, sha256: 'hash' }],
			},
		} as AsyncMessage);
	}
}

describe('MediaUploadsConsumer', () => {
	const raw = Buffer.from('raw');
	const poster = Buffer.from('poster');
	const video = Buffer.from('mp4');
	const imageData = { buffers: {}, metadata: {} };

	beforeEach(() => {
		vi.clearAllMocks();
		claimUploadResult.mockResolvedValue(true);
		isUploadAttemptExpired.mockResolvedValue(false);
		mockS3Actions.downloadObjectBuffer.mockResolvedValue(raw);
		processVideo.mockResolvedValue({ video, poster });
		transform.mockResolvedValue(imageData);
		uploadFinals.mockResolvedValue({
			imageUrls: ['a_original'],
			videoUrls: ['a_video'],
			imageWidths: [1],
			imageHeights: [1],
			finalObjectKeys: [],
		});
	});

	it('compresses videos with the configured limits and transforms their poster', async () => {
		const status = await new TestConsumer().run('video/mp4');

		expect(status).toBe(ConsumerStatus.ACK);
		expect(processVideo).toHaveBeenCalledWith(raw, {
			compressionQuality: 40,
			maximumDurationSeconds: 12,
		});
		expect(transform).toHaveBeenCalledWith(poster, false, 'post', 80);
		expect(uploadFinals).toHaveBeenCalledWith([{ ...imageData, video }]);
		expect(mockUploadStatus.emitUploadCompleted).toHaveBeenCalledWith(
			'u1',
			'a1',
			expect.objectContaining({ videoUrls: ['a_video'], imageHashes: ['hash'] }),
		);
	});

	it.each([
		{ name: 'the originating request id', requestId: 'request-1', expected: 'request-1' },
		{ name: 'the upload id for jobs without one', requestId: undefined, expected: 'u1' },
	])('processes the job under $name', async ({ requestId, expected }) => {
		let contextId: string | undefined;
		transform.mockImplementation(async () => {
			contextId = getLogContext()?.id;
			return imageData;
		});

		await new TestConsumer().run('image/png', requestId);

		expect(contextId).toBe(expected);
	});

	it('leaves images out of the video pipeline', async () => {
		await new TestConsumer().run('image/png');

		expect(processVideo).not.toHaveBeenCalled();
		expect(transform).toHaveBeenCalledWith(raw, false, 'post', 80);
	});

	it('tells the uploader why a video was rejected', async () => {
		processVideo.mockRejectedValue(new Error('too long', { cause: MEDIA_REJECTED_ERROR_CODE }));

		const status = await new TestConsumer().run('video/mp4');

		expect(status).toBe(ConsumerStatus.DROP);
		expect(mockUploadStatus.emitUploadFailure).toHaveBeenCalledWith(
			'u1',
			'too long',
			'MEDIA_REJECTED',
			'a1',
		);
	});

	it('hides internal errors', async () => {
		processVideo.mockRejectedValue(new Error('spawn ffmpeg ENOENT'));

		await new TestConsumer().run('video/mp4');

		expect(mockUploadStatus.emitUploadFailure).toHaveBeenCalledWith(
			'u1',
			'Media processing failed. Please try again.',
			'TRANSFORM_FAILED',
			'a1',
		);
	});

	it('skips jobs whose request already expired', async () => {
		isUploadAttemptExpired.mockResolvedValue(true);

		expect(await new TestConsumer().run('video/mp4')).toBe(ConsumerStatus.DROP);
		expect(processVideo).not.toHaveBeenCalled();
		expect(uploadFinals).not.toHaveBeenCalled();
	});

	it('deletes the final files when the request expired during processing', async () => {
		claimUploadResult.mockResolvedValue(false);

		expect(await new TestConsumer().run('video/mp4')).toBe(ConsumerStatus.DROP);
		expect(mockS3Actions.deleteBatchFromBucket).toHaveBeenCalledWith('posts', [
			'a_original',
			'a_video',
		]);
		expect(mockUploadStatus.emitUploadCompleted).not.toHaveBeenCalled();
	});
});
