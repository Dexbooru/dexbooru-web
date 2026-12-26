import { isVideoContentType } from '#lib/shared/helpers/media.ts';
import { filesToBase64Strings } from './images';

const MEDIA_LOAD_TIMEOUT_MS = 10_000;
const POSTER_SEEK_SECONDS = 1;

export type TUploadFilePreview = {
	id: string;
	/** Data URL of the image or video frame. Empty when the browser cannot render one. */
	imageBase64: string;
	file: File;
};

type TVideoPreview = {
	durationSeconds: number | null;
	imageBase64: string;
};

const waitForMediaEvent = (video: HTMLVideoElement, eventName: 'loadeddata' | 'seeked') =>
	new Promise<void>((resolve, reject) => {
		const timeout = setTimeout(() => reject(new Error('timeout')), MEDIA_LOAD_TIMEOUT_MS);
		video.addEventListener(
			eventName,
			() => {
				clearTimeout(timeout);
				resolve();
			},
			{ once: true },
		);
		video.addEventListener(
			'error',
			() => {
				clearTimeout(timeout);
				reject(new Error('unsupported'));
			},
			{ once: true },
		);
	});

/** Files the browser cannot decode yield an unknown duration and are left to the server to check. */
const readVideoPreview = async (file: File): Promise<TVideoPreview> => {
	const video = document.createElement('video');
	const objectUrl = URL.createObjectURL(file);
	const preview: TVideoPreview = { durationSeconds: null, imageBase64: '' };

	try {
		video.muted = true;
		video.preload = 'auto';
		const loaded = waitForMediaEvent(video, 'loadeddata');
		video.src = objectUrl;
		await loaded;
		if (Number.isFinite(video.duration)) preview.durationSeconds = video.duration;
		if (video.videoWidth === 0) return preview;

		const seeked = waitForMediaEvent(video, 'seeked');
		video.currentTime = Math.min(POSTER_SEEK_SECONDS, (preview.durationSeconds ?? 0) / 2);
		await seeked;

		const canvas = document.createElement('canvas');
		canvas.width = video.videoWidth;
		canvas.height = video.videoHeight;
		canvas.getContext('2d')?.drawImage(video, 0, 0);
		preview.imageBase64 = canvas.toDataURL('image/webp');
		return preview;
	} catch {
		return preview;
	} finally {
		video.removeAttribute('src');
		video.load();
		URL.revokeObjectURL(objectUrl);
	}
};

export const getPreviewKey = ({ imageBase64, file }: Omit<TUploadFilePreview, 'id'>) =>
	isVideoContentType(file.type) ? `${file.name}-${file.size}-${file.lastModified}` : imageBase64;

export const createUploadPreviews = async (
	files: File[],
	maximumVideoDurationSeconds: number,
): Promise<{ errors: string[]; previews: TUploadFilePreview[] }> => {
	const errors: string[] = [];
	const previews = await Promise.all(
		files.map(async (file) => {
			if (!isVideoContentType(file.type)) {
				const { failedFiles, results } = await filesToBase64Strings([file]);
				errors.push(...failedFiles);
				return results[0] ?? null;
			}

			const { durationSeconds, imageBase64 } = await readVideoPreview(file);
			// The server allows the same rounding slack for container timestamps.
			if (durationSeconds !== null && durationSeconds > maximumVideoDurationSeconds + 0.5) {
				errors.push(
					`${file.name} is longer than the maximum video length of ${maximumVideoDurationSeconds} seconds`,
				);
				return null;
			}
			return { file, imageBase64 };
		}),
	);

	const seenKeys = new Set<string>();
	const uniquePreviews: TUploadFilePreview[] = [];
	for (const preview of previews) {
		if (!preview) continue;
		const key = getPreviewKey(preview);
		if (seenKeys.has(key)) continue;
		seenKeys.add(key);
		uniquePreviews.push({ ...preview, id: crypto.randomUUID() });
	}
	return { errors, previews: uniquePreviews };
};
