import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockS3Actions } from '../../../mocks/aws/s3';
import { mockUploadStatus } from '../../../mocks/events/uploadStatus';
import { mockMediaUploadsPublish } from '../../../mocks/rabbitmq/publishers/mediaUploads';

const { expireUploadAttempt } = vi.hoisted(() => ({ expireUploadAttempt: vi.fn() }));

vi.mock('#lib/server/uploads/attemptLedger.ts', () => ({ expireUploadAttempt }));
vi.mock('#lib/server/uploads/uploadQueueLedger.ts', () => ({
	enqueueUploadQueue: vi.fn().mockResolvedValue(undefined),
	leaveUploadQueue: vi.fn().mockResolvedValue(undefined),
}));

describe('processMediaUpload', () => {
	beforeEach(async () => {
		vi.clearAllMocks();
		expireUploadAttempt.mockResolvedValue(null);
		const { mockImageHelpers } = await import('../../../mocks/helpers/images');
		mockImageHelpers.hashFile.mockResolvedValue('sha256-hash');
		mockS3Actions.uploadRawToArtifactsBucket.mockResolvedValue('http://example/temp');
		mockS3Actions.deleteTempArtifactsByUploadId.mockResolvedValue(1);
		mockUploadStatus.waitForUploadCompletion.mockResolvedValue({
			imageUrls: ['https://cdn.example/image'],
			imageWidths: [100],
			imageHeights: [80],
			imageHashes: ['sha256-hash'],
		});
	});

	it('emits progress when emitProgress is true', async () => {
		const { processMediaUpload } = await import('#lib/server/uploads/processMediaUpload.ts');
		const file = new File([Buffer.from('png')], 'a.png', { type: 'image/png' });

		await processMediaUpload({
			resourceType: 'posts',
			files: [file],
			isNsfw: false,
			uploadId: 'upload-posts',
			emitProgress: true,
		});

		expect(mockUploadStatus.emitUploadProgress).toHaveBeenCalled();
		expect(mockMediaUploadsPublish).toHaveBeenCalledWith(
			'media_uploads',
			expect.objectContaining({
				uploadId: 'upload-posts',
				resourceType: 'posts',
				images: [
					expect.objectContaining({
						tempObjectKey: expect.stringMatching(/^uploads\/posts\/[0-9a-f-]{36}\/0$/),
					}),
				],
			}),
		);
	});

	it('does not emit progress when emitProgress is false', async () => {
		const { processMediaUpload } = await import('#lib/server/uploads/processMediaUpload.ts');
		const file = new File([Buffer.from('png')], 'a.png', { type: 'image/png' });

		await processMediaUpload({
			resourceType: 'collections',
			files: [file],
			isNsfw: true,
			uploadId: 'upload-collections',
			emitProgress: false,
		});

		expect(mockUploadStatus.emitUploadProgress).not.toHaveBeenCalled();
		expect(mockMediaUploadsPublish).toHaveBeenCalledWith(
			'media_uploads',
			expect.objectContaining({
				uploadId: 'upload-collections',
				resourceType: 'collections',
			}),
		);
		expect(mockS3Actions.deleteTempArtifactsByUploadId).toHaveBeenCalledWith(
			'collections',
			mockMediaUploadsPublish.mock.calls[0]?.[1].attemptId,
		);
	});

	it('routes jobs containing a video to their own queue with a longer timeout', async () => {
		const { processMediaUpload } = await import('#lib/server/uploads/processMediaUpload.ts');
		const image = new File(['png'], 'a.png', { type: 'image/png' });
		const video = new File(['mp4'], 'a.mp4', { type: 'video/mp4' });

		await processMediaUpload({ resourceType: 'posts', files: [image], uploadId: 'images' });
		await processMediaUpload({ resourceType: 'posts', files: [image, video], uploadId: 'mixed' });

		expect(mockMediaUploadsPublish.mock.calls.map(([routingKey]) => routingKey)).toEqual([
			'media_uploads',
			'video_uploads',
		]);
		const [imageTimeout, videoTimeout] = mockUploadStatus.waitForUploadCompletion.mock.calls.map(
			([, timeoutMs]) => timeoutMs as number,
		);
		expect(videoTimeout).toBeGreaterThan(imageTimeout!);
	});

	it('uses a fresh attempt for every request, even when the upload id is reused', async () => {
		const { processMediaUpload } = await import('#lib/server/uploads/processMediaUpload.ts');
		const files = [new File(['png'], 'a.png', { type: 'image/png' })];

		await processMediaUpload({ resourceType: 'posts', files, uploadId: 'same' });
		await processMediaUpload({ resourceType: 'posts', files, uploadId: 'same' });

		const attemptIds = mockMediaUploadsPublish.mock.calls.map(([, job]) => job.attemptId);
		expect(new Set(attemptIds).size).toBe(2);
		expect(mockUploadStatus.waitForUploadCompletion.mock.calls.map(([id]) => id)).toEqual(
			attemptIds,
		);
	});

	it('expires the attempt and leaves no unhandled rejection when publishing fails', async () => {
		const { processMediaUpload } = await import('#lib/server/uploads/processMediaUpload.ts');
		const unhandled = vi.fn();
		process.on('unhandledRejection', unhandled);
		mockMediaUploadsPublish.mockRejectedValueOnce(new Error('broker down'));
		mockUploadStatus.waitForUploadCompletion.mockImplementationOnce(() =>
			Promise.reject(new Error('timed out')),
		);

		await expect(
			processMediaUpload({
				resourceType: 'posts',
				files: [new File(['png'], 'a.png', { type: 'image/png' })],
			}),
		).rejects.toThrow('broker down');
		await new Promise((resolve) => setTimeout(resolve, 10));
		process.off('unhandledRejection', unhandled);

		expect(unhandled).not.toHaveBeenCalled();
		expect(expireUploadAttempt).toHaveBeenCalledTimes(1);
	});
});
