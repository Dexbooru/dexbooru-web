import type { WebpOptions } from 'sharp';

export const WEBP_QUALITY = 95;
export const LOSSLESS_COMPRESSION_QUALITY = 100;

export const getWebpOptions = (compressionQuality: number): WebpOptions =>
	compressionQuality >= LOSSLESS_COMPRESSION_QUALITY
		? WEBP_OPTIONS
		: { quality: Math.max(1, Math.round(compressionQuality)) };

export const WEBP_OPTIONS: WebpOptions = {
	quality: WEBP_QUALITY,
	lossless: true,
};
