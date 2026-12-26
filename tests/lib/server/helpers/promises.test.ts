import { settleAll } from '#lib/server/helpers/promises.ts';
import { describe, expect, it } from 'vitest';

describe('settleAll', () => {
	it('returns every result in order', async () => {
		await expect(settleAll([Promise.resolve(1), Promise.resolve(2)])).resolves.toEqual([1, 2]);
	});

	it('waits for pending work before rejecting', async () => {
		let finished = false;
		const slow = new Promise<void>((resolve) =>
			setTimeout(() => {
				finished = true;
				resolve();
			}, 20),
		);

		await expect(settleAll([Promise.reject(new Error('failed')), slow])).rejects.toThrow('failed');
		expect(finished).toBe(true);
	});
});
