import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockLogger } from './mocks/logging/logger';

const { mockDev } = vi.hoisted(() => ({
	mockDev: { value: false },
}));

vi.mock('$app/env', () => ({
	get dev() {
		return mockDev.value;
	},
	building: false,
	browser: false,
}));

vi.mock('#lib/server/rabbitmq/client.ts', () => ({
	default: null,
}));

const { handleError } = await import('../src/hooks.server.ts');

describe('handleError', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockDev.value = false;
	});

	it('passes expected app errors through unchanged', async () => {
		const error = { status: 404, message: 'Post not found' };

		await expect(
			handleError({
				kind: 'app',
				error,
				event: {} as never,
			}),
		).resolves.toEqual(error);
		expect(mockLogger.error).not.toHaveBeenCalled();
	});

	it('keeps framework 404 messages instead of masking them as 500s', async () => {
		const error = { status: 404, message: 'Not Found' };

		await expect(
			handleError({
				kind: 'framework',
				error,
				event: {} as never,
			}),
		).resolves.toEqual(error);
		expect(mockLogger.error).not.toHaveBeenCalled();
	});

	it('hides unexpected error details in production', async () => {
		mockDev.value = false;
		const error = new Error('secret stack');

		await expect(
			handleError({
				kind: 'unknown',
				error,
				event: {} as never,
			}),
		).resolves.toEqual({ message: 'Internal Server Error' });
		expect(mockLogger.error).toHaveBeenCalled();
	});

	it('returns unexpected error details in development', async () => {
		mockDev.value = true;
		const error = new Error('secret stack');

		await expect(
			handleError({
				kind: 'unknown',
				error,
				event: {} as never,
			}),
		).resolves.toEqual({ message: 'Error: secret stack' });
	});
});
