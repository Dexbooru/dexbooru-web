import { readApiJson } from '#lib/client/helpers/apiJson.ts';
import { describe, expect, it } from 'vitest';

describe('readApiJson', () => {
	it('revives ISO date strings from API JSON payloads', async () => {
		const response = new Response(
			JSON.stringify({
				status: 200,
				message: 'ok',
				data: {
					createdAt: '2024-01-02T03:04:05.000Z',
					updatedAt: '2024-02-03T04:05:06.000Z',
					title: 'kept',
				},
			}),
		);

		const body = await readApiJson<{
			status: number;
			message: string;
			data: { createdAt: Date; updatedAt: Date; title: string };
		}>(response);

		expect(body.data.createdAt).toBeInstanceOf(Date);
		expect(body.data.updatedAt).toBeInstanceOf(Date);
		expect(body.data.createdAt.toISOString()).toBe('2024-01-02T03:04:05.000Z');
		expect(body.data.title).toBe('kept');
	});
});
