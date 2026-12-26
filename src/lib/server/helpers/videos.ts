import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import {
	FFMPEG_COMMAND,
	FFPROBE_COMMAND,
	VIDEO_AUDIO_BITRATE,
	VIDEO_BEST_CRF,
	VIDEO_DURATION_TOLERANCE_SECONDS,
	VIDEO_MAXIMUM_DIMENSION,
	VIDEO_POSTER_TIMEOUT_MS,
	VIDEO_PROBE_TIMEOUT_MS,
	VIDEO_TRANSCODE_TIMEOUT_MS,
	VIDEO_WORST_CRF,
} from '../constants/videos';
import { MEDIA_REJECTED_ERROR_CODE } from '../constants/upload';
import type { TMediaProbe, TProbedStream } from '../types/videos';

const execFileAsync = promisify(execFile);

// Forcing the demuxer and protocol stops a disguised playlist from reading local files or URLs.
const SAFE_INPUT_ARGS = ['-protocol_whitelist', 'file', '-f', 'mov'];
const FFMPEG_BASE_ARGS = ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y'];

type TRawProbe = {
	format?: { duration?: string };
	streams?: {
		index: number;
		codec_type?: string;
		codec_name?: string;
		bit_rate?: string;
		duration?: string;
		disposition?: { attached_pic?: number };
	}[];
};

export type TProcessVideoOptions = {
	compressionQuality: number;
	maximumDurationSeconds: number;
};

const toPositiveNumber = (value: string | undefined): number | null => {
	const parsed = Number(value);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

export const compressionQualityToCrf = (quality: number): number => {
	const clamped = Math.min(100, Math.max(1, quality));
	return Math.round(VIDEO_WORST_CRF - (clamped / 100) * (VIDEO_WORST_CRF - VIDEO_BEST_CRF));
};

export const parseProbe = (raw: TRawProbe): TMediaProbe => {
	const streams = raw.streams ?? [];
	const toStream = (stream: (typeof streams)[number] | undefined): TProbedStream | null =>
		stream
			? {
					index: stream.index,
					codec: stream.codec_name ?? '',
					bitrate: toPositiveNumber(stream.bit_rate),
				}
			: null;

	const isCoverArt = (stream: (typeof streams)[number]) => stream.disposition?.attached_pic === 1;
	const durations = [raw.format?.duration, ...streams.map((stream) => stream.duration)]
		.map(toPositiveNumber)
		.filter((duration) => duration !== null);

	return {
		durationSeconds: durations.length > 0 ? Math.max(...durations) : null,
		video: toStream(streams.find((s) => s.codec_type === 'video' && !isCoverArt(s))),
		audio: toStream(streams.find((s) => s.codec_type === 'audio')),
	};
};

export const assertMediaAcceptable = (probe: TMediaProbe, maximumDurationSeconds: number) => {
	if (!probe.video) {
		throw new Error('The uploaded file does not contain any video.', {
			cause: MEDIA_REJECTED_ERROR_CODE,
		});
	}
	if (probe.durationSeconds === null) {
		throw new Error('The length of the uploaded video could not be determined.', {
			cause: MEDIA_REJECTED_ERROR_CODE,
		});
	}
	if (probe.durationSeconds > maximumDurationSeconds + VIDEO_DURATION_TOLERANCE_SECONDS) {
		throw new Error(
			`The uploaded video is ${Math.ceil(probe.durationSeconds)} seconds long, which exceeds the maximum length of ${maximumDurationSeconds} seconds.`,
			{ cause: MEDIA_REJECTED_ERROR_CODE },
		);
	}
};

export const buildTranscodeArgs = (
	inputPath: string,
	outputPath: string,
	probe: TMediaProbe,
	{ compressionQuality, maximumDurationSeconds }: TProcessVideoOptions,
): string[] => {
	const { video, audio } = probe;
	const args = [...FFMPEG_BASE_ARGS, ...SAFE_INPUT_ARGS, '-i', inputPath];

	if (video) {
		args.push(
			'-map',
			`0:${video.index}`,
			'-c:v',
			'libx264',
			'-preset',
			'veryfast',
			'-crf',
			String(compressionQualityToCrf(compressionQuality)),
			'-vf',
			`scale=w='min(${VIDEO_MAXIMUM_DIMENSION},iw)':h='min(${VIDEO_MAXIMUM_DIMENSION},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2`,
			'-pix_fmt',
			'yuv420p',
		);
		// Re-encoding an already efficient H.264 file must not make it larger.
		if (video.codec === 'h264' && video.bitrate) {
			args.push('-maxrate', String(video.bitrate), '-bufsize', String(video.bitrate * 2));
		}
	}

	if (audio) {
		const bitrate = Math.min(VIDEO_AUDIO_BITRATE, audio.bitrate ?? VIDEO_AUDIO_BITRATE);
		args.push('-map', `0:${audio.index}`, '-c:a', 'aac', '-b:a', String(bitrate));
	}

	return [
		...args,
		// Uploads can carry GPS coordinates and device details.
		'-map_metadata',
		'-1',
		'-map_chapters',
		'-1',
		'-t',
		String(maximumDurationSeconds + VIDEO_DURATION_TOLERANCE_SECONDS),
		'-movflags',
		'+faststart',
		'-f',
		'mp4',
		outputPath,
	];
};

const buildPosterArgs = (videoPath: string, posterPath: string): string[] => [
	...FFMPEG_BASE_ARGS,
	...SAFE_INPUT_ARGS,
	'-i',
	videoPath,
	'-vf',
	'thumbnail=30,scale=trunc(iw*sar/2)*2:ih,setsar=1',
	'-frames:v',
	'1',
	'-c:v',
	'png',
	'-f',
	'image2',
	'-update',
	'1',
	posterPath,
];

const isToolFailure = (error: unknown) =>
	error instanceof Error && 'code' in error && typeof error.code !== 'number';

const probeMedia = async (inputPath: string): Promise<TMediaProbe> => {
	try {
		const { stdout } = await execFileAsync(
			FFPROBE_COMMAND,
			[
				'-v',
				'error',
				...SAFE_INPUT_ARGS,
				'-show_entries',
				'format=duration:stream=index,codec_type,codec_name,bit_rate,duration:stream_disposition=attached_pic',
				'-of',
				'json',
				inputPath,
			],
			{ timeout: VIDEO_PROBE_TIMEOUT_MS, killSignal: 'SIGKILL' },
		);
		return parseProbe(JSON.parse(stdout) as TRawProbe);
	} catch (error) {
		if (isToolFailure(error)) throw error;
	}
	throw new Error('The uploaded file is not a valid MP4 file.', {
		cause: MEDIA_REJECTED_ERROR_CODE,
	});
};

export const processVideo = async (
	input: Buffer,
	options: TProcessVideoOptions,
): Promise<{ video: Buffer; poster: Buffer }> => {
	const directory = await mkdtemp(join(tmpdir(), 'dexbooru-video-'));
	const inputPath = join(directory, 'input');
	const outputPath = join(directory, 'output.mp4');
	const posterPath = join(directory, 'poster.png');

	try {
		await writeFile(inputPath, input);
		const probe = await probeMedia(inputPath);
		assertMediaAcceptable(probe, options.maximumDurationSeconds);

		await execFileAsync(FFMPEG_COMMAND, buildTranscodeArgs(inputPath, outputPath, probe, options), {
			timeout: VIDEO_TRANSCODE_TIMEOUT_MS,
			killSignal: 'SIGKILL',
		});
		await execFileAsync(FFMPEG_COMMAND, buildPosterArgs(outputPath, posterPath), {
			timeout: VIDEO_POSTER_TIMEOUT_MS,
			killSignal: 'SIGKILL',
		});

		const [video, poster] = await Promise.all([readFile(outputPath), readFile(posterPath)]);
		return { video, poster };
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
};

export const assertVideoToolsAvailable = async (): Promise<void> => {
	for (const command of [FFMPEG_COMMAND, FFPROBE_COMMAND]) {
		try {
			await execFileAsync(command, ['-version'], { timeout: VIDEO_PROBE_TIMEOUT_MS });
		} catch (error) {
			const isMissing = error instanceof Error && 'code' in error && error.code === 'ENOENT';
			const reason = isMissing
				? 'was not found on PATH'
				: `could not be run (${error instanceof Error ? error.message : String(error)})`;
			throw new Error(
				`Video uploads require ${command}, which ${reason}. Fix this, or set "allowVideoUploads" to false.`,
				{ cause: error },
			);
		}
	}
};
