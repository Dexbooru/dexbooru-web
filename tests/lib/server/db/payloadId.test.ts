import { describe, expect, it } from 'vitest';
import { indexPayloadsById, readPayloadId } from '#lib/server/db/payloadId.ts';

describe('payloadId', () => {
	it('reads a string id from a selected payload', () => {
		expect(readPayloadId({ id: 'post-1', tagString: 'a' })).toBe('post-1');
	});

	it('throws when the payload has no string id', () => {
		expect(() => readPayloadId({ tagString: 'a' })).toThrow(
			'Prisma payload is missing a string id',
		);
		expect(() => readPayloadId({ id: 12 })).toThrow('Prisma payload is missing a string id');
	});

	it('indexes payloads by id', () => {
		const indexed = indexPayloadsById([
			{ id: 'a', name: 'one' },
			{ id: 'b', name: 'two' },
		]);

		expect(indexed.get('a')?.name).toBe('one');
		expect(indexed.get('b')?.name).toBe('two');
		expect(indexed.get('missing')).toBeUndefined();
	});
});
