import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockLogger } from './mocks/logging/logger';

const { mockDev, ensureApplicationConfigurationLoaded, ensureUploadPipelineBootstrapped } =
	vi.hoisted(() => ({
		mockDev: { value: false },
		ensureApplicationConfigurationLoaded: vi.fn(),
		ensureUploadPipelineBootstrapped: vi.fn(),
	}));

vi.mock('$app/env', () => ({
	get dev() {
		return mockDev.value;
	},
	building: false,
	browser: false,
}));

vi.mock('#lib/server/applicationConfiguration/index.ts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	ensureApplicationConfigurationLoaded,
}));

vi.mock('#lib/server/uploads/bootstrap.ts', () => ({
	ensureUploadPipelineBootstrapped,
}));

vi.mock('#lib/server/rabbitmq/client.ts', () => ({
	default: null,
}));

const { handle, handleError } = await import('../src/hooks.server.ts');
const { getLogContext, runWithLogContext } = await import('#lib/server/logging/requestContext.ts');

const createEvent = (path: string, overrides: Record<string, unknown> = {}) =>
	({
		request: new Request(`http://localhost${path}`),
		url: new URL(`http://localhost${path}`),
		route: { id: '/posts/[postId]' },
		params: {},
		locals: {},
		cookies: { get: () => undefined },
		isSubRequest: false,
		...overrides,
	}) as never;

describe('handle', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		ensureApplicationConfigurationLoaded.mockResolvedValue(undefined);
		ensureUploadPipelineBootstrapped.mockResolvedValue(undefined);
	});

	it('returns the request id that is in scope while the request is handled', async () => {
		let contextId: string | undefined;
		const response = await handle({
			event: createEvent('/posts/1'),
			resolve: async () => {
				contextId = getLogContext()?.id;
				return new Response('ok');
			},
		});

		expect(contextId).toBeTruthy();
		expect(response.headers.get('X-Request-Id')).toBe(contextId);
	});

	it.each([
		{ status: 200, level: 'info' },
		{ status: 404, level: 'warn' },
		{ status: 503, level: 'error' },
	] as const)('logs a $status completion at $level', async ({ status, level }) => {
		await handle({
			event: createEvent('/posts/1', { params: { postId: '1' } }),
			resolve: async () => new Response(null, { status }),
		});

		expect(mockLogger[level]).toHaveBeenCalledExactlyOnceWith(`GET /posts/[postId] ${status}`, {
			status,
			durationMs: expect.any(Number),
			params: { postId: '1' },
		});
	});

	it('only logs allowlisted query params', async () => {
		await handle({
			event: createEvent('/oauth/process?dexbooru-session=jwt&code=abc&pageNumber=2', {
				route: { id: '/oauth/process' },
			}),
			resolve: async () => new Response('ok'),
		});

		const logged = JSON.stringify(mockLogger.info.mock.calls);
		expect(logged).not.toContain('jwt');
		expect(logged).not.toContain('abc');
		expect(mockLogger.info).toHaveBeenCalledWith(
			'GET /oauth/process 200',
			expect.objectContaining({ query: { pageNumber: '2' } }),
		);
	});

	it('logs a 500 and rethrows when the request setup fails', async () => {
		ensureApplicationConfigurationLoaded.mockRejectedValue(new Error('config down'));

		await expect(
			handle({ event: createEvent('/posts/1'), resolve: async () => new Response('ok') }),
		).rejects.toThrow('config down');
		expect(mockLogger.error).toHaveBeenCalledWith(
			'GET /posts/[postId] 500',
			expect.objectContaining({ status: 500 }),
		);
	});

	it('bootstraps shared resources outside the request context', async () => {
		let bootstrapContext: unknown = 'unset';
		ensureUploadPipelineBootstrapped.mockImplementation(async () => {
			await Promise.resolve();
			bootstrapContext = getLogContext();
		});

		await handle({ event: createEvent('/posts/1'), resolve: async () => new Response('ok') });

		expect(bootstrapContext).toBeUndefined();
	});

	it('reuses the parent request id for internal sub-requests', async () => {
		const response = await runWithLogContext({ id: 'parent' }, () =>
			handle({
				event: createEvent('/api/posts', { isSubRequest: true }),
				resolve: async () => new Response('ok'),
			}),
		);

		expect(response.headers.get('X-Request-Id')).toBe('parent');
	});

	it('adds the request id to responses with immutable headers', async () => {
		const response = await handle({
			event: createEvent('/posts/1'),
			resolve: async () => Response.redirect('http://localhost/login', 302),
		});

		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe('http://localhost/login');
		expect(response.headers.get('X-Request-Id')).toBeTruthy();
	});
});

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
