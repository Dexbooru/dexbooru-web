import { describe, expect, it, vi } from 'vitest';
import { mockPrisma } from '../../../mocks';
import { buildDefaultApplicationConfiguration } from '#lib/shared/applicationConfiguration/index.ts';
import { assertVideoToolsAvailable } from '#lib/server/helpers/videos.ts';
import { validateApplicationConfigurationUpdate } from '#lib/server/applicationConfiguration/index.ts';

vi.mock('#lib/server/helpers/videos.ts', () => ({ assertVideoToolsAvailable: vi.fn() }));

describe('validateApplicationConfigurationUpdate', () => {
	it('rejects invalid min-max auth relationships', async () => {
		await expect(
			validateApplicationConfigurationUpdate(
				{
					minimumUsernameLength: 20,
					maximumUsernameLength: 10,
				},
				buildDefaultApplicationConfiguration(),
			),
		).rejects.toThrow('minimumUsernameLength');
	});

	it('rejects reduced varchar lengths below current row data max', async () => {
		mockPrisma.$queryRaw.mockResolvedValue([{ maxLength: 120 }]);
		await expect(
			validateApplicationConfigurationUpdate(
				{
					maximumTagLength: 100,
				},
				{
					...buildDefaultApplicationConfiguration(),
					maximumTagLength: 150,
				},
			),
		).rejects.toThrow('cannot reduce limit');
	});

	it('rejects increased minimumUsernameLength above the shortest existing username', async () => {
		mockPrisma.$queryRaw.mockResolvedValue([{ minLength: 3 }]);
		await expect(
			validateApplicationConfigurationUpdate(
				{
					minimumUsernameLength: 5,
				},
				buildDefaultApplicationConfiguration(),
			),
		).rejects.toThrow('cannot raise minimum length');
	});

	it('allows increased minimumUsernameLength when existing usernames meet the new minimum', async () => {
		mockPrisma.$queryRaw.mockResolvedValue([{ minLength: 6 }]);
		await expect(
			validateApplicationConfigurationUpdate(
				{
					minimumUsernameLength: 5,
				},
				buildDefaultApplicationConfiguration(),
			),
		).resolves.toBeUndefined();
	});

	it('rejects sauceNao similarity outside 1..100', async () => {
		await expect(
			validateApplicationConfigurationUpdate(
				{ sauceNaoMinimumSimilarity: 0 },
				buildDefaultApplicationConfiguration(),
			),
		).rejects.toThrow('"sauceNaoMinimumSimilarity" must be greater than or equal to 1.');

		await expect(
			validateApplicationConfigurationUpdate(
				{ sauceNaoMinimumSimilarity: 101 },
				buildDefaultApplicationConfiguration(),
			),
		).rejects.toThrow('"sauceNaoMinimumSimilarity" must be less than or equal to 100.');
	});

	it('allows increased minimumUsernameLength when there are no users', async () => {
		mockPrisma.$queryRaw.mockResolvedValue([{ minLength: null }]);
		await expect(
			validateApplicationConfigurationUpdate(
				{
					minimumUsernameLength: 5,
				},
				buildDefaultApplicationConfiguration(),
			),
		).resolves.toBeUndefined();
	});

	it.each(['imageCompressionQuality', 'videoCompressionQuality'] as const)(
		'keeps %s within 1..100',
		async (key) => {
			const current = buildDefaultApplicationConfiguration();
			await expect(validateApplicationConfigurationUpdate({ [key]: 0 }, current)).rejects.toThrow(
				`"${key}" must be greater than or equal to 1.`,
			);
			await expect(validateApplicationConfigurationUpdate({ [key]: 101 }, current)).rejects.toThrow(
				`"${key}" must be less than or equal to 100.`,
			);
		},
	);

	it('only allows turning video uploads on when the video tools are available', async () => {
		const current = buildDefaultApplicationConfiguration();
		const enabled = { ...current, allowVideoUploads: true };
		vi.mocked(assertVideoToolsAvailable).mockRejectedValue(new Error('missing tools'));

		await expect(
			validateApplicationConfigurationUpdate({ allowVideoUploads: true }, current),
		).rejects.toThrow('missing tools');
		await expect(
			validateApplicationConfigurationUpdate({ allowVideoUploads: false }, enabled),
		).resolves.toBeUndefined();
	});
});
