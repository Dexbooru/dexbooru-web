import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.unmock('#lib/server/db/actions/preference.ts');

import { mockPrisma } from '../../mocks/prisma';
import {
	advanceLastSeenChangelogVersion,
	findUserPreferences,
	createUserPreferences,
	updateUserPreferences,
} from '#lib/server/db/actions/preference.ts';

describe('preference actions', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('findUserPreferences', () => {
		it('should call prisma.userPreference.findFirst with correct arguments', async () => {
			const userId = 'u1';
			mockPrisma.userPreference.findFirst.mockResolvedValue({ userId, autoBlurNsfw: true });
			const result = await findUserPreferences(userId);
			expect(result.autoBlurNsfw).toBe(true);
			expect(mockPrisma.userPreference.findFirst).toHaveBeenCalledWith({
				where: { userId },
			});
		});
	});

	describe('createUserPreferences', () => {
		it('should call prisma.userPreference.create with correct arguments', async () => {
			const userId = 'u1';
			await createUserPreferences(userId);
			expect(mockPrisma.userPreference.create).toHaveBeenCalledWith({
				data: { userId },
			});
		});
	});

	describe('updateUserPreferences', () => {
		it('should call prisma.userPreference.upsert with correct arguments', async () => {
			const userId = 'u1';
			const data = { autoBlurNsfw: false };
			await updateUserPreferences(userId, data);
			expect(mockPrisma.userPreference.upsert).toHaveBeenCalledWith({
				where: { userId },
				create: expect.objectContaining({ userId }),
				update: data,
			});
		});
	});

	describe('advanceLastSeenChangelogVersion', () => {
		const setupTx = () => {
			const tx = {
				$queryRaw: vi.fn(),
				userPreference: {
					createMany: vi.fn(),
					update: vi.fn(),
				},
			};
			mockPrisma.$transaction.mockImplementation(async (cb: (client: typeof tx) => unknown) => {
				return await cb(tx);
			});
			return tx;
		};

		it('locks and updates an existing row when the requested version is newer', async () => {
			const tx = setupTx();
			tx.$queryRaw.mockResolvedValue([{ lastSeenChangelogVersion: '1.0.0' }]);

			const result = await advanceLastSeenChangelogVersion('u1', '1.1.0');

			expect(result).toEqual({ lastSeenChangelogVersion: '1.1.0', updated: true });
			expect(tx.userPreference.update).toHaveBeenCalledWith({
				where: { userId: 'u1' },
				data: { lastSeenChangelogVersion: '1.1.0' },
			});
		});

		it('does not regress when the locked row already has an equal or newer version', async () => {
			const tx = setupTx();
			tx.$queryRaw.mockResolvedValue([{ lastSeenChangelogVersion: '2.0.0' }]);

			const result = await advanceLastSeenChangelogVersion('u1', '1.1.0');

			expect(result).toEqual({ lastSeenChangelogVersion: '2.0.0', updated: false });
			expect(tx.userPreference.update).not.toHaveBeenCalled();
		});

		it('creates a preference row with skipDuplicates when none exists yet', async () => {
			const tx = setupTx();
			tx.$queryRaw.mockResolvedValue([]);
			tx.userPreference.createMany.mockResolvedValue({ count: 1 });

			const result = await advanceLastSeenChangelogVersion('u1', '1.0.0');

			expect(result).toEqual({ lastSeenChangelogVersion: '1.0.0', updated: true });
			expect(tx.userPreference.createMany).toHaveBeenCalledWith({
				data: [expect.objectContaining({ userId: 'u1', lastSeenChangelogVersion: '1.0.0' })],
				skipDuplicates: true,
			});
			expect(tx.userPreference.update).not.toHaveBeenCalled();
		});

		it('re-locks and preserves a higher version after a concurrent insert race', async () => {
			const tx = setupTx();
			tx.$queryRaw
				.mockResolvedValueOnce([])
				.mockResolvedValueOnce([{ lastSeenChangelogVersion: '1.2.0' }]);
			tx.userPreference.createMany.mockResolvedValue({ count: 0 });

			const result = await advanceLastSeenChangelogVersion('u1', '1.1.0');

			expect(result).toEqual({ lastSeenChangelogVersion: '1.2.0', updated: false });
			expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
			expect(tx.userPreference.update).not.toHaveBeenCalled();
		});
	});
});
