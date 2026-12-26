import { FILE_IMAGE_ACCEPT } from './images';

export const VIDEO_MEDIA_SUFFIX = '_video';

export const FILE_VIDEO_REGEX = /^video\/mp4$/;

export const FILE_POST_MEDIA_ACCEPT = [...FILE_IMAGE_ACCEPT, 'video/mp4', '.mp4'];
