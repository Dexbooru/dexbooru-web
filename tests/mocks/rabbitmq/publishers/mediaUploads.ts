import { vi } from 'vitest';

export const mockMediaUploadsPublish = vi.fn().mockResolvedValue(undefined);

vi.mock('#lib/server/rabbitmq/publishers/mediaUploads.ts', () => ({
	MediaUploadsPublisher: {
		ROUTING_KEY: 'media_uploads',
		VIDEO_ROUTING_KEY: 'video_uploads',
	},
	default: {
		publish: mockMediaUploadsPublish,
	},
}));
