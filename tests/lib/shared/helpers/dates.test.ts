import { describe, expect, it } from 'vitest';
import { reviveJsonDates } from '#lib/shared/helpers/dates.ts';

describe('reviveJsonDates', () => {
	it('revives ISO date strings on known date keys', () => {
		const revived = reviveJsonDates<{ createdAt: Date; updatedAt: Date; title: string }>({
			createdAt: '2024-01-02T03:04:05.000Z',
			updatedAt: '2024-02-03T04:05:06.000Z',
			title: 'kept',
		});

		expect(revived.createdAt).toBeInstanceOf(Date);
		expect(revived.updatedAt).toBeInstanceOf(Date);
		expect(revived.createdAt.toISOString()).toBe('2024-01-02T03:04:05.000Z');
		expect(revived.title).toBe('kept');
	});

	it('revives nested objects and arrays', () => {
		const revived = reviveJsonDates<{
			comments: Array<{ createdAt: Date; author: { createdAt: Date } }>;
			sentAt: Date;
			superRolePromotionAt: Date;
			lastSyncedAt: Date;
			expiresAt: Date;
		}>({
			comments: [
				{
					createdAt: '2024-03-04T05:06:07.000Z',
					author: { createdAt: '2024-03-01T00:00:00.000Z' },
				},
			],
			sentAt: '2024-04-05T06:07:08.000Z',
			superRolePromotionAt: '2024-05-06T07:08:09.000Z',
			lastSyncedAt: '2024-06-07T08:09:10.000Z',
			expiresAt: '2024-07-08T09:10:11.000Z',
		});

		expect(revived.comments[0]?.createdAt).toBeInstanceOf(Date);
		expect(revived.comments[0]?.author.createdAt).toBeInstanceOf(Date);
		expect(revived.sentAt).toBeInstanceOf(Date);
		expect(revived.superRolePromotionAt).toBeInstanceOf(Date);
		expect(revived.lastSyncedAt).toBeInstanceOf(Date);
		expect(revived.expiresAt).toBeInstanceOf(Date);
	});

	it('leaves already-revived Date values intact', () => {
		const createdAt = new Date('2024-01-01T00:00:00.000Z');
		const revived = reviveJsonDates<{ createdAt: Date }>({ createdAt });

		expect(revived.createdAt).toBe(createdAt);
	});

	it('returns non-object values unchanged', () => {
		expect(reviveJsonDates<null>(null)).toBeNull();
		expect(reviveJsonDates<string>('plain')).toBe('plain');
		expect(reviveJsonDates<number>(12)).toBe(12);
	});
});
