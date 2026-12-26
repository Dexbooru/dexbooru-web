import { describe, expect, it } from 'vitest';
import {
	buildDefaultApplicationConfiguration,
	flattenApplicationConfigurationYaml,
	nestApplicationConfiguration,
} from '#lib/shared/applicationConfiguration/index.ts';

describe('application configuration YAML helpers', () => {
	it('flattens nested YAML sections into flat configuration keys', () => {
		const flattened = flattenApplicationConfigurationYaml({
			labels: {
				maximumTagLength: 120,
			},
			posts: {
				maximumTagsPerPost: 30,
				maximumPostDescriptionLength: 900,
			},
			rateLimit: {
				likePostRateLimitMax: 20,
			},
		});

		expect(flattened.maximumTagLength).toBe(120);
		expect(flattened.maximumTagsPerPost).toBe(30);
		expect(flattened.maximumPostDescriptionLength).toBe(900);
		expect(flattened.likePostRateLimitMax).toBe(20);
	});

	it('throws for unknown section keys', () => {
		const invalidYaml = {
			invalid: { foo: 1 },
		};
		expect(() =>
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			flattenApplicationConfigurationYaml(invalidYaml as any),
		).toThrow('Unknown application configuration section');
	});

	it('throws for unknown nested keys', () => {
		const invalidYaml = {
			labels: {
				foo: 99,
			},
		};
		expect(() =>
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			flattenApplicationConfigurationYaml(invalidYaml as any),
		).toThrow('Unknown key "foo"');
	});

	it('nests a flat runtime configuration into sectioned keys', () => {
		const nested = nestApplicationConfiguration(buildDefaultApplicationConfiguration());

		expect(nested.labels.maximumTagLength).toBe(75);
		expect(nested.posts.maximumTagsPerPost).toBe(20);
		expect(nested.comments.maximumCommentContentLength).toBe(1500);
		expect(nested.rateLimit.likePostRateLimitWindowMs).toBe(60_000);
		expect(nested.sauceNao.sauceNaoMinimumSimilarity).toBe(70);
	});

	it('parses sauceNao minimum similarity as a number', () => {
		const flattened = flattenApplicationConfigurationYaml({
			sauceNao: { sauceNaoMinimumSimilarity: 82.5 },
		});

		expect(flattened.sauceNaoMinimumSimilarity).toBe(82.5);
	});

	it('rejects non-numeric values for numeric keys', () => {
		expect(() =>
			flattenApplicationConfigurationYaml({
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				labels: { maximumTagLength: '12' as any },
			}),
		).toThrow('Expected a number, received string');
	});

	it('parses and nests boolean changelog auto-open configuration values', () => {
		const flattened = flattenApplicationConfigurationYaml({
			changelog: {
				autoOpenChangelogModalForUsers: false,
				autoOpenChangelogModalForGuests: true,
			},
		});

		expect(flattened.autoOpenChangelogModalForUsers).toBe(false);
		expect(flattened.autoOpenChangelogModalForGuests).toBe(true);

		const nested = nestApplicationConfiguration(buildDefaultApplicationConfiguration());
		expect(nested.changelog.autoOpenChangelogModalForUsers).toBe(true);
		expect(nested.changelog.autoOpenChangelogModalForGuests).toBe(false);
	});

	it('rejects non-boolean values for boolean keys', () => {
		expect(() =>
			flattenApplicationConfigurationYaml({
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				changelog: { autoOpenChangelogModalForUsers: 1 as any },
			}),
		).toThrow('Expected a boolean, received number');
	});

	it('supports the videos section and image compression', () => {
		const flattened = flattenApplicationConfigurationYaml({
			images: { imageCompressionQuality: 80 },
			videos: {
				allowVideoUploads: true,
				maximumVideoUploadSizeMb: 50,
				maximumVideoDurationSeconds: 90,
			},
		});

		expect(flattened).toEqual({
			imageCompressionQuality: 80,
			allowVideoUploads: true,
			maximumVideoUploadSizeMb: 50,
			maximumVideoDurationSeconds: 90,
		});
		expect(nestApplicationConfiguration(buildDefaultApplicationConfiguration()).videos).toEqual({
			allowVideoUploads: false,
			maximumVideoUploadSizeMb: 25,
			maximumVideoDurationSeconds: 60,
			videoCompressionQuality: 75,
		});
	});

	it.each([
		{ videos: { maximumVideoDurationSeconds: 0 } },
		{ videos: { maximumVideoDurationSeconds: 1.5 } },
		{ videos: { maximumVideoUploadSizeMb: Number.POSITIVE_INFINITY } },
		{ videos: { videoCompressionQuality: 101 } },
		{ images: { imageCompressionQuality: Number.NaN } },
	])('rejects out-of-range media settings: %o', (yaml) => {
		expect(() => flattenApplicationConfigurationYaml(yaml)).toThrow('Invalid value for');
	});
});
