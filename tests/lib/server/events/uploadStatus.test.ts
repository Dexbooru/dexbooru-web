import { beforeEach, describe, expect, it, vi } from 'vitest';

const { redisStore } = vi.hoisted(() => ({ redisStore: new Map<string, string>() }));

vi.unmock('#lib/server/events/uploadStatus.ts');
vi.unmock('#lib/server/db/redis.ts');

vi.mock('#lib/server/db/redis.ts', () => {
	const client = {
		publish: vi.fn(async () => 0),
		set: vi.fn(async (key: string, value: string) => {
			if (redisStore.has(key)) return null;
			redisStore.set(key, value);
			return 'OK';
		}),
		get: vi.fn(async (key: string) => redisStore.get(key) ?? null),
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
		redisStore.clear();
		vi.resetModules();
	});

	it('resolves waitForUploadCompletion when a completed event arrives', async () => {
		const { emitUploadCompleted, waitForUploadCompletion } =
			await import('#lib/server/events/uploadStatus.ts');

		const uploadId = crypto.randomUUID();
		const attemptId = crypto.randomUUID();
		const waitPromise = waitForUploadCompletion(attemptId, 2_000);

		await emitUploadCompleted(uploadId, attemptId, {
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
		const attemptId = crypto.randomUUID();
		const waitPromise = waitForUploadCompletion(attemptId, 2_000);

		await emitUploadFailure(
			uploadId,
			'Image processing failed. Please try again.',
			undefined,
			attemptId,
		);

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
		const attemptId = crypto.randomUUID();
		const waitPromise = waitForUploadCompletion(attemptId, 2_000);
		await emitUploadFailure(
			uploadId,
			'The video is too long.',
			MEDIA_REJECTED_ERROR_CODE,
			attemptId,
		);

		await expect(waitPromise).rejects.toMatchObject({
			message: 'The video is too long.',
			cause: MEDIA_REJECTED_ERROR_CODE,
		});
	});

	const result = { imageUrls: ['a'], imageWidths: [1], imageHeights: [1], imageHashes: ['h'] };

	it('ignores results of another attempt that reuses the upload id', async () => {
		const { emitUploadCompleted, waitForUploadCompletion } =
			await import('#lib/server/events/uploadStatus.ts');
		const waitPromise = waitForUploadCompletion('mine', 50);

		await emitUploadCompleted('shared-upload', 'theirs', result);

		await expect(waitPromise).rejects.toThrow('timed out');
	});

	it('stops the worker from claiming a result once the request has timed out', async () => {
		const { waitForUploadCompletion } = await import('#lib/server/events/uploadStatus.ts');
		const { claimUploadResult, isUploadAttemptExpired } =
			await import('#lib/server/uploads/attemptLedger.ts');

		await expect(waitForUploadCompletion('late', 10)).rejects.toThrow('timed out');

		expect(await isUploadAttemptExpired('late')).toBe(true);
		expect(await claimUploadResult('late', result)).toBe(false);
	});

	it('recovers a claimed result whose completion event was lost', async () => {
		const { waitForUploadCompletion } = await import('#lib/server/events/uploadStatus.ts');
		const { claimUploadResult } = await import('#lib/server/uploads/attemptLedger.ts');
		expect(await claimUploadResult('lost', result)).toBe(true);

		await expect(waitForUploadCompletion('lost', 10)).resolves.toEqual(result);
	});
});
