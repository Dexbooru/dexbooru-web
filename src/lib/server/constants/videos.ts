export const FFMPEG_COMMAND = 'ffmpeg';
export const FFPROBE_COMMAND = 'ffprobe';

export const VIDEO_PROBE_TIMEOUT_MS = 15_000;
export const VIDEO_POSTER_TIMEOUT_MS = 60_000;
export const VIDEO_TRANSCODE_TIMEOUT_MS = 240_000;

// Container timestamps routinely run slightly past the nominal length.
export const VIDEO_DURATION_TOLERANCE_SECONDS = 0.5;

export const VIDEO_MAXIMUM_DIMENSION = 1920;
export const VIDEO_AUDIO_BITRATE = 128_000;

export const VIDEO_BEST_CRF = 18;
export const VIDEO_WORST_CRF = 51;
