import { describe, expect, it } from 'vitest';
import {
	findVideoUrlForImage,
	getMediaGroupId,
	getPostMediaFileError,
} from '#lib/shared/helpers/media.ts';

const limits = {
	allowVideoUploads: true,
	maximumPostImageUploadSizeMb: 1,
	maximumVideoUploadSizeMb: 2,
};
const fileOf = (type: string, sizeMb: number) =>
	new File([new Uint8Array(sizeMb * 1_000_000)], 'file', { type });

describe('getPostMediaFileError', () => {
	it('refuses videos but not images when video uploads are off', () => {
		const imagesOnly = { ...limits, allowVideoUploads: false };
		expect(getPostMediaFileError(fileOf('video/mp4', 1), imagesOnly)).toContain('not enabled');
		expect(getPostMediaFileError(fileOf('image/png', 1), imagesOnly)).toBeNull();
	});

	it('accepts MP4 up to the video limit', () => {
		expect(getPostMediaFileError(fileOf('video/mp4', 2), limits)).toBeNull();
		expect(getPostMediaFileError(fileOf('video/mp4', 2.1), limits)).toContain('2 MB');
	});

	it('keeps images on their own limit', () => {
		expect(getPostMediaFileError(fileOf('image/png', 1), limits)).toBeNull();
		expect(getPostMediaFileError(fileOf('image/png', 1.5), limits)).toContain('1 MB');
	});

	it('rejects other formats and empty files', () => {
		for (const type of ['video/webm', 'audio/mp4', 'audio/x-m4a']) {
			expect(getPostMediaFileError(fileOf(type, 1), limits)).toContain('not a supported');
		}
		expect(getPostMediaFileError(fileOf('video/mp4', 0), limits)).toContain('empty');
	});
});

describe('media urls', () => {
	const base = 'https://cdn.example/posts/some_path/abc';

	it('groups every variant of an upload', () => {
		for (const suffix of ['original', 'preview', 'nsfw_preview', 'video']) {
			expect(getMediaGroupId(`${base}_${suffix}`)).toBe(base);
		}
	});

	it('pairs a poster with its video only', () => {
		const videoUrls = ['https://cdn.example/posts/other_video', `${base}_video`];

		expect(findVideoUrlForImage(`${base}_original`, videoUrls)).toBe(`${base}_video`);
		expect(findVideoUrlForImage('https://cdn.example/posts/x_original', videoUrls)).toBe(undefined);
		expect(findVideoUrlForImage(`${base}_original`, undefined)).toBeUndefined();
	});
});
