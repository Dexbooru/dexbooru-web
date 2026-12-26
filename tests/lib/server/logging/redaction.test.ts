import { describe, it, expect } from 'vitest';
import { redaction } from '#lib/server/logging/redaction.ts';

describe('redaction', () => {
	it.each([
		{
			name: 'password fields',
			input: {
				username: 'alice',
				password: 'super-secret',
				confirmedPassword: 'super-secret',
			},
			forbidden: ['super-secret'],
		},
		{
			name: 'case-insensitive Email',
			input: { Username: 'a', EMail: 'alice@example.com' },
			forbidden: ['alice@example.com', '@example'],
		},
		{
			name: 'otp and tokens',
			input: {
				otpCode: '123456',
				token: 'bearer-xx',
				tokenId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
			},
			forbidden: ['123456', 'bearer-xx', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
		},
		{
			name: 'nested object',
			input: {
				user: { email: 'nested@test.com', name: 'visible' },
				password: 'UniquePasswordToken999',
			},
			forbidden: ['nested@test.com', 'UniquePasswordToken999'],
		},
	])('redacts $name', ({ input, forbidden }) => {
		const out = redaction(input) as Record<string, unknown>;
		const json = JSON.stringify(out);
		for (const secret of forbidden) {
			expect(json).not.toContain(secret);
		}
		expect(json).toContain('[REDACTED]');
	});

	it('preserves non-sensitive fields', () => {
		const out = redaction({ username: 'bob', rememberMe: 'on' }) as Record<string, unknown>;
		expect(out.username).toBe('bob');
		expect(out.rememberMe).toBe('on');
	});

	it('redacts session tokens and challenge ids by key', () => {
		expect(redaction({ 'dexbooru-session': 'abc', challengeId: 'def' })).toEqual({
			'dexbooru-session': '[REDACTED]',
			challengeId: '[REDACTED]',
		});
	});

	it('scrubs JWTs and sensitive query params inside strings', () => {
		const url = '/oauth/process?application=google&dexbooru-session=abc.def&code=xyz&page=2';
		expect(redaction(url)).toBe(
			'/oauth/process?application=google&dexbooru-session=[REDACTED]&code=[REDACTED]&page=2',
		);
		expect(redaction('bad token eyJhbGci.eyJpZCI6.c2ln here')).toBe('bad token [REDACTED] here');
	});

	it.each([
		{ name: 'after encoded characters', input: 'u%3DeyJh.eyJp.c2ln', output: 'u%3D[REDACTED]' },
		{ name: 'after other segments', input: 'a.b.eyJh.eyJp.c2ln', output: 'a.b.[REDACTED]' },
		{
			name: 'more than once',
			input: 'eyJh.eyJp.c2ln eyJx.eyJy.eno',
			output: '[REDACTED] [REDACTED]',
		},
		{ name: 'but not incomplete tokens', input: 'eyJh.eyJp', output: 'eyJh.eyJp' },
	])('redacts JWTs $name', ({ input, output }) => {
		expect(redaction(input)).toBe(output);
	});

	it.each([
		{ name: 'without dots', input: 'eyJ'.repeat(200_000) },
		{ name: 'with one dot', input: `${'eyJ'.repeat(200_000)}.a` },
		{ name: 'with many dots', input: 'eyJ.'.repeat(200_000) },
		{ name: 'as query params', input: '?token='.repeat(100_000) },
	])('stays fast on hostile input $name', ({ input }) => {
		const startedAt = performance.now();
		redaction(input);
		expect(performance.now() - startedAt).toBeLessThan(1000);
	});

	it('keeps error details, codes and causes', () => {
		const error = Object.assign(new Error('outer', { cause: new Error('inner') }), {
			code: 'P2002',
		});
		expect(redaction({ error })).toEqual({
			error: {
				name: 'Error',
				message: 'outer',
				stack: expect.stringContaining('outer'),
				code: 'P2002',
				cause: expect.objectContaining({ message: 'inner' }),
			},
		});
	});

	it('handles values JSON.stringify cannot or should not serialize', () => {
		const circular: Record<string, unknown> = {
			count: 1n,
			bytes: Buffer.from('abc'),
			invalidDate: new Date(NaN),
			file: new File([], 'a.png'),
		};
		circular.self = circular;
		expect(redaction(circular)).toEqual({
			count: '1',
			bytes: '[Binary:3 bytes]',
			invalidDate: null,
			file: '[File:a.png]',
			self: '[Circular]',
		});
	});

	it('does not mistake a repeated reference for a cycle', () => {
		const shared = { id: 1 };
		expect(redaction([shared, shared])).toEqual([shared, shared]);
	});

	it('truncates very deep objects', () => {
		let deep: Record<string, unknown> = {};
		for (let index = 0; index < 20; index++) deep = { deep };
		expect(JSON.stringify(redaction(deep))).toContain('[Truncated]');
	});

	it('leaves scalars unchanged', () => {
		expect(redaction('plain')).toBe('plain');
		expect(redaction(null)).toBe(null);
		expect(redaction(42)).toBe(42);
	});
});
