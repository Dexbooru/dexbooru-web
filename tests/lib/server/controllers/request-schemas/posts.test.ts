import {
	CreatePostSchema,
	GetSourceSuggestionsSchema,
} from '#lib/server/controllers/request-schemas/posts.ts';
import { setApplicationConfigurationInMemory } from '#lib/server/applicationConfiguration/index.ts';
import { beforeEach, describe, expect, it } from 'vitest';

const image = new File([Uint8Array.from([1, 2, 3])], 'pic.png', { type: 'image/png' });

const baseForm = {
	sourceLink: 'https://example.com/art',
	description: 'A description',
	postPictures: [image],
	isNsfw: 'false',
	tags: 'solo',
	artists: 'artist',
	ignoreDuplicates: 'false',
};

describe('CreatePostSchema source fields', () => {
	it('turns an empty source field into undefined and normalizes a character name', () => {
		const parsed = CreatePostSchema.form.parse({
			...baseForm,
			characterName: 'Hatsune Miku',
			sourceTitle: '',
			sourceType: '',
		});

		expect(parsed.characterName).toBe('hatsune_miku');
		expect(parsed.sourceTitle).toBeUndefined();
		expect(parsed.sourceType).toBeUndefined();
	});

	it('rejects an invalid source type and accepts a known one', () => {
		const invalid = CreatePostSchema.form.safeParse({
			...baseForm,
			sourceType: 'COMIC',
		});
		const valid = CreatePostSchema.form.safeParse({
			...baseForm,
			sourceType: 'ANIME',
		});

		expect(invalid.success).toBe(false);
		expect(valid.success).toBe(true);
		if (!valid.success) return;
		expect(valid.data.sourceType).toBe('ANIME');
	});
});

describe('CreatePostSchema media files', () => {
	const parse = (...postPictures: File[]) =>
		CreatePostSchema.form.safeParse({ ...baseForm, postPictures });
	const video = (sizeMb: number) =>
		new File([new Uint8Array(sizeMb * 1_000_000)], 'clip.mp4', { type: 'video/mp4' });

	beforeEach(() => setApplicationConfigurationInMemory({ allowVideoUploads: true }));

	it('rejects videos when video uploads are off', () => {
		setApplicationConfigurationInMemory({ allowVideoUploads: false });
		const result = parse(video(1));

		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.message).not.toContain('MP4');
		expect(parse(image).success).toBe(true);
	});

	it('accepts videos above the image limit and mixed posts', () => {
		expect(parse(video(10), image).success).toBe(true);
	});

	it('rejects videos above the video limit with the configured sizes', () => {
		const result = parse(video(26));

		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.message).toContain('25 MB for videos');
	});

	it('rejects unsupported containers and too many files', () => {
		expect(parse(new File(['x'], 'clip.webm', { type: 'video/webm' })).success).toBe(false);
		expect(parse(image, image, image, image).success).toBe(false);
	});
});

describe('GetSourceSuggestionsSchema', () => {
	it('uses the configured image size limit', () => {
		const file = new File([new Uint8Array(4_000_000)], 'a.png', { type: 'image/png' });
		const isAccepted = () => GetSourceSuggestionsSchema.form.safeParse({ image: file }).success;

		setApplicationConfigurationInMemory({ maximumPostImageUploadSizeMb: 5 });
		expect(isAccepted()).toBe(true);
		setApplicationConfigurationInMemory({ maximumPostImageUploadSizeMb: 3.5 });
		expect(isAccepted()).toBe(false);
	});
});
