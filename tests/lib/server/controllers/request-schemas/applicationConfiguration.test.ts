import { describe, expect, it } from 'vitest';
import { ApplicationConfigurationUpdateSchema } from '#lib/server/controllers/request-schemas/applicationConfiguration.ts';

describe('application configuration update schema', () => {
	it('accepts sauceNao similarity from 1 through 100', () => {
		const low = ApplicationConfigurationUpdateSchema.body.safeParse({
			sauceNaoMinimumSimilarity: 1,
		});
		const high = ApplicationConfigurationUpdateSchema.body.safeParse({
			sauceNaoMinimumSimilarity: 100,
		});

		expect(low.success).toBe(true);
		expect(high.success).toBe(true);
		if (!low.success || !high.success) return;
		expect(low.data.sauceNaoMinimumSimilarity).toBe(1);
		expect(high.data.sauceNaoMinimumSimilarity).toBe(100);
	});

	it('rejects sauceNao similarity outside 1..100', () => {
		const low = ApplicationConfigurationUpdateSchema.body.safeParse({
			sauceNaoMinimumSimilarity: 0,
		});
		const high = ApplicationConfigurationUpdateSchema.body.safeParse({
			sauceNaoMinimumSimilarity: 101,
		});

		expect(low.success).toBe(false);
		expect(high.success).toBe(false);
	});

	it('accepts boolean changelog modal auto-open settings', () => {
		const result = ApplicationConfigurationUpdateSchema.body.safeParse({
			autoOpenChangelogModalForUsers: false,
			autoOpenChangelogModalForGuests: true,
		});

		expect(result.success).toBe(true);
		if (!result.success) return;
		expect(result.data.autoOpenChangelogModalForUsers).toBe(false);
		expect(result.data.autoOpenChangelogModalForGuests).toBe(true);
	});

	it('rejects non-boolean changelog modal auto-open settings', () => {
		const result = ApplicationConfigurationUpdateSchema.body.safeParse({
			autoOpenChangelogModalForUsers: 'true',
		});

		expect(result.success).toBe(false);
	});

	it('accepts video limits and compression qualities', () => {
		const result = ApplicationConfigurationUpdateSchema.body.safeParse({
			allowVideoUploads: true,
			maximumVideoUploadSizeMb: 12.5,
			maximumVideoDurationSeconds: 30,
			videoCompressionQuality: 1,
			imageCompressionQuality: 100,
		});

		expect(result.success).toBe(true);
	});

	it.each([
		{ allowVideoUploads: 'true' },
		{ videoCompressionQuality: 0 },
		{ videoCompressionQuality: 101 },
		{ imageCompressionQuality: 50.5 },
		{ maximumVideoDurationSeconds: 1.5 },
		{ maximumVideoUploadSizeMb: 0 },
	])('rejects %o', (body) => {
		expect(ApplicationConfigurationUpdateSchema.body.safeParse(body).success).toBe(false);
	});
});
