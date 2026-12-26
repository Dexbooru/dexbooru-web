import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TMediaUploadJob } from '#lib/server/types/upload.ts';

vi.unmock('#lib/server/rabbitmq/publishers/mediaUploads.ts');

vi.mock('#lib/server/rabbitmq/client.ts', () => ({
	default: null,
}));

describe('MediaUploadsPublisher', () => {
	beforeEach(() => {
		vi.resetModules();
	});

	it('maps job payloads to the wire DTO', async () => {
		const { MediaUploadsPublisher } =
			await import('#lib/server/rabbitmq/publishers/mediaUploads.ts');
		const publisher = Object.create(MediaUploadsPublisher.prototype) as InstanceType<
			typeof MediaUploadsPublisher
		>;

		const job: TMediaUploadJob = {
			uploadId: 'upload-1',
			attemptId: 'attempt-1',
			resourceType: 'posts',
			isNsfw: true,
			requestId: 'request-1',
			images: [
				{
					index: 0,
					tempObjectKey: 'uploads/posts/upload-1/0',
					contentType: 'image/png',
					sha256: 'hash',
				},
			],
		};

		expect(publisher.toMessageDto(job)).toEqual(job);
	});
});
