import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.unmock('#lib/server/events/uploadStatus.ts');
vi.unmock('#lib/server/db/redis.ts');

vi.mock('#lib/server/db/redis.ts', () => {
	const client = {
		publish: vi.fn(async () => 0),
		duplicate: () => client,
		connect: vi.fn(async () => client),
		subscribe: vi.fn(async () => undefined),
		isOpen: true,
	};
	return { default: client };
});

vi.mock('#lib/server/logging/logger.ts', () => ({
	default: {
		info: vi.fn(),
		error: vi.fn(),
		warn: vi.fn(),
		debug: vi.fn(),
	},
}));

describe('uploadStatus events', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.resetModules();
	});

	it('resolves waitForUploadCompletion when a completed event arrives', async () => {
		const { emitUploadCompleted, waitForUploadCompletion } =
			await import('#lib/server/events/uploadStatus.ts');

		const uploadId = crypto.randomUUID();
		const waitPromise = waitForUploadCompletion(uploadId, 2_000);

		await emitUploadCompleted(uploadId, {
			imageUrls: ['https://cdn.example/posts/a_original'],
			imageWidths: [100],
			imageHeights: [80],
			imageHashes: ['abc'],
		});

		await expect(waitPromise).resolves.toEqual({
			imageUrls: ['https://cdn.example/posts/a_original'],
			imageWidths: [100],
			imageHeights: [80],
			imageHashes: ['abc'],
		});
	});

	it('rejects waitForUploadCompletion when a failed event arrives', async () => {
		const { emitUploadFailure, waitForUploadCompletion } =
			await import('#lib/server/events/uploadStatus.ts');

		const uploadId = crypto.randomUUID();
		const waitPromise = waitForUploadCompletion(uploadId, 2_000);

		await emitUploadFailure(uploadId, 'Image processing failed. Please try again.');

		await expect(waitPromise).rejects.toThrow('Image processing failed. Please try again.');
	});

	it('emits progress events locally', async () => {
		const { emitUploadProgress, emitLocalUploadStatus, uploadStatusEmitter } =
			await import('#lib/server/events/uploadStatus.ts');

		const uploadId = crypto.randomUUID();
		const messages: string[] = [];

		const onEvent = (event: { kind: string; message?: string }) => {
			if (event.kind === 'progress' && event.message) {
				messages.push(event.message);
			}
		};

		uploadStatusEmitter.on(uploadId, onEvent);

		await emitUploadProgress(uploadId, 'Hashing original files...');
		emitLocalUploadStatus({
			uploadId,
			kind: 'progress',
			message: 'Processing images...',
		});

		uploadStatusEmitter.off(uploadId, onEvent);

		expect(messages).toEqual(['Hashing original files...', 'Processing images...']);
	});

	it('passes the failure code on as the error cause', async () => {
		const { emitUploadFailure, waitForUploadCompletion } =
			await import('#lib/server/events/uploadStatus.ts');
		const { MEDIA_REJECTED_ERROR_CODE } = await import('#lib/server/constants/upload.ts');

		const uploadId = crypto.randomUUID();
		const waitPromise = waitForUploadCompletion(uploadId, 2_000);
		await emitUploadFailure(uploadId, 'The video is too long.', MEDIA_REJECTED_ERROR_CODE);

		await expect(waitPromise).rejects.toMatchObject({
			message: 'The video is too long.',
			cause: MEDIA_REJECTED_ERROR_CODE,
		});
	});
});
