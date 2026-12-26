import type { TApplicationConfiguration } from '../applicationConfiguration/types';
import { FILE_VIDEO_REGEX } from '../constants/media';
import { isFileImage } from './images';

const MEDIA_VARIANT_SUFFIX_REGEX = /_(?:original|nsfw_preview|preview|video)$/;

export type TPostMediaLimits = Pick<
	TApplicationConfiguration,
	'allowVideoUploads' | 'maximumPostImageUploadSizeMb' | 'maximumVideoUploadSizeMb'
>;

export const isVideoContentType = (contentType: string) => FILE_VIDEO_REGEX.test(contentType);

export const getPostMediaFileError = (file: File, limits: TPostMediaLimits): string | null => {
	if (file.size === 0) return 'At least one of the files contained empty data';

	const fileSizeMb = file.size / 1000 / 1000;

	if (isFileImage(file)) {
		return fileSizeMb > limits.maximumPostImageUploadSizeMb
			? `At least one of the image files exceeded the maximum upload size of ${limits.maximumPostImageUploadSizeMb} MB`
			: null;
	}

	if (isVideoContentType(file.type)) {
		if (!limits.allowVideoUploads) return 'Video uploads are not enabled on this instance';
		return fileSizeMb > limits.maximumVideoUploadSizeMb
			? `At least one of the video files exceeded the maximum upload size of ${limits.maximumVideoUploadSizeMb} MB`
			: null;
	}

	return `At least one of the files was not a supported image${limits.allowVideoUploads ? ' or MP4 file' : ''}`;
};

export const getMediaGroupId = (mediaUrl: string) =>
	mediaUrl.replace(MEDIA_VARIANT_SUFFIX_REGEX, '');

export const findVideoUrlForImage = (
	imageUrl: string,
	videoUrls: string[] | undefined,
): string | undefined => {
	const groupId = getMediaGroupId(imageUrl);
	return videoUrls?.find((videoUrl) => getMediaGroupId(videoUrl) === groupId);
};
