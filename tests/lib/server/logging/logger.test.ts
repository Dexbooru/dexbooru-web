import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import winston from 'winston';

vi.unmock('#lib/server/logging/logger.ts');

const loadLogger = async (env: Record<string, string>) => {
	vi.resetModules();
	for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
	return await import('#lib/server/logging/logger.ts');
};

describe('logger', () => {
	let lines: string[];

	beforeEach(() => {
		lines = [];
		vi.spyOn(winston.transports.Console.prototype, 'log').mockImplementation(
			(...args: unknown[]) => {
				const [info, next] = args as [Record<symbol, string>, () => void];
				lines.push(info[Symbol.for('message')] ?? '');
				next();
			},
		);
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllEnvs();
	});

	const lastEntry = () => JSON.parse(lines.at(-1) ?? '');

	describe('in production', () => {
		it('writes one uncoloured JSON line per entry', async () => {
			const { default: logger } = await loadLogger({ NODE_ENV: 'production' });
			logger.info('Post created', { postId: '1' });

			expect(lines).toHaveLength(1);
			expect(lines[0]).not.toContain('\n');
			expect(lastEntry()).toEqual({
				level: 'info',
				message: 'Post created',
				postId: '1',
				timestamp: expect.any(String),
			});
		});

		it.each(['error-only', 'message and error', 'metadata'])(
			'keeps the message and stack for errors passed as %s',
			async (style) => {
				const { default: logger } = await loadLogger({ NODE_ENV: 'production' });
				const error = new Error('boom', { cause: new Error('root') });
				if (style === 'error-only') logger.error(error);
				else if (style === 'metadata') logger.error('Failed', { error });
				else logger.error('Failed', error);

				expect(lastEntry()).toMatchObject({
					level: 'error',
					message: style === 'error-only' ? 'boom' : 'Failed',
					error: {
						message: 'boom',
						stack: expect.stringContaining('Error: boom'),
						cause: { message: 'root' },
					},
				});
			},
		);

		it('redacts secrets in metadata and messages', async () => {
			const { default: logger } = await loadLogger({ NODE_ENV: 'production' });
			logger.warn('Bad url /oauth/process?dexbooru-session=abc', { password: 'hunter2' });

			expect(lines[0]).not.toContain('abc');
			expect(lines[0]).not.toContain('hunter2');
		});

		it('never throws for unserializable metadata', async () => {
			const { default: logger } = await loadLogger({ NODE_ENV: 'production' });
			const hostile = {
				get value() {
					throw new Error('getter');
				},
			};

			expect(() => logger.info('hostile', { hostile, count: 1n })).not.toThrow();
			expect(lastEntry().message).toBe('[Unserializable log entry]');
		});

		it('adds the request context without overriding metadata', async () => {
			const { default: logger } = await loadLogger({ NODE_ENV: 'production' });
			const { runWithLogContext } = await import('#lib/server/logging/requestContext.ts');
			runWithLogContext({ id: 'r1', userId: 'actor' }, () =>
				logger.info('Role changed', { userId: 'target' }),
			);

			expect(lastEntry()).toMatchObject({
				userId: 'target',
				request: { id: 'r1', userId: 'actor' },
			});
		});
	});

	it('writes readable stacks outside production', async () => {
		const { default: logger } = await loadLogger({ NODE_ENV: 'development' });
		logger.error('Failed', { postId: '1', error: new Error('boom') });

		expect(lines[0]).toContain('Failed {"postId":"1"');
		expect(lines[0]).toContain('\nError: boom\n');
	});

	it.each([
		{ input: 'debug', expected: 'debug' },
		{ input: ' WARN ', expected: 'warn' },
		{ input: 'nonsense', expected: 'info' },
		{ input: 'toString', expected: 'info' },
		{ input: '', expected: 'info' },
	])('resolves LOG_LEVEL "$input" to $expected', async ({ input, expected }) => {
		const { default: logger } = await loadLogger({ LOG_LEVEL: input });
		expect(logger.level).toBe(expected);
	});
});
