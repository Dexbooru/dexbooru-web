import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FFMPEG_COMMAND, FFPROBE_COMMAND } from '#lib/server/constants/videos.ts';
import {
	assertMediaAcceptable,
	assertVideoToolsAvailable,
	buildTranscodeArgs,
	compressionQualityToCrf,
	parseProbe,
	processVideo,
} from '#lib/server/helpers/videos.ts';
import { MEDIA_REJECTED_ERROR_CODE } from '#lib/server/constants/upload.ts';

const h264 = { index: 0, codec: 'h264', bitrate: 500_000 };
const aac = { index: 1, codec: 'aac', bitrate: 64_000 };
const probe = { durationSeconds: 10, video: h264, audio: aac };

describe('compressionQualityToCrf', () => {
	it('maps higher quality to a lower CRF and clamps out-of-range values', () => {
		expect(compressionQualityToCrf(100)).toBe(18);
		expect(compressionQualityToCrf(75)).toBe(26);
		expect(compressionQualityToCrf(1)).toBe(51);
		expect(compressionQualityToCrf(500)).toBe(18);
		expect(compressionQualityToCrf(-5)).toBe(51);
	});
});

describe('parseProbe', () => {
	it('does not mistake cover art for a video stream', () => {
		const parsed = parseProbe({
			format: { duration: '3.5' },
			streams: [
				{ index: 0, codec_type: 'audio', codec_name: 'aac', bit_rate: '96000' },
				{ index: 1, codec_type: 'video', codec_name: 'mjpeg', disposition: { attached_pic: 1 } },
			],
		});

		expect(parsed.video).toBeNull();
		expect(parsed.audio).toEqual({ index: 0, codec: 'aac', bitrate: 96_000 });
	});

	it('uses the longest reported duration', () => {
		const parsed = parseProbe({
			format: { duration: '1' },
			streams: [{ index: 0, codec_type: 'video', duration: '900' }],
		});

		expect(parsed.durationSeconds).toBe(900);
	});
});

describe('assertMediaAcceptable', () => {
	it('enforces the configured length with a small tolerance', () => {
		expect(() => assertMediaAcceptable({ ...probe, durationSeconds: 60.4 }, 60)).not.toThrow();
		expect(() => assertMediaAcceptable({ ...probe, durationSeconds: 61 }, 60)).toThrow(
			'maximum length of 60 seconds',
		);
	});

	it('rejects files without streams or a known length', () => {
		expect(() => assertMediaAcceptable({ ...probe, video: null }, 60)).toThrow(
			expect.objectContaining({ cause: MEDIA_REJECTED_ERROR_CODE }),
		);
		expect(() => assertMediaAcceptable({ ...probe, durationSeconds: null }, 60)).toThrow(
			expect.objectContaining({ cause: MEDIA_REJECTED_ERROR_CODE }),
		);
	});
});

describe('buildTranscodeArgs', () => {
	const options = { compressionQuality: 75, maximumDurationSeconds: 60 };

	it('caps H.264 re-encodes at the source bitrate', () => {
		const args = buildTranscodeArgs('in', 'out', probe, options);
		expect(args[args.indexOf('-maxrate') + 1]).toBe('500000');
		expect(args[args.indexOf('-b:a') + 1]).toBe('64000');

		const hevc = buildTranscodeArgs(
			'in',
			'out',
			{ ...probe, video: { ...h264, codec: 'hevc' } },
			options,
		);
		expect(hevc).not.toContain('-maxrate');
	});

	it('restricts the input to local MP4 data', () => {
		const args = buildTranscodeArgs('in', 'out', probe, options);
		const beforeInput = args.slice(0, args.indexOf('-i')).join(' ');
		expect(beforeInput).toContain('-protocol_whitelist file -f mov');
	});
});

describe('video tool failures', () => {
	let directory: string;
	const useFakeTools = (script: string) => {
		for (const command of [FFMPEG_COMMAND, FFPROBE_COMMAND]) {
			writeFileSync(join(directory, command), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
		}
	};

	beforeEach(() => {
		directory = mkdtempSync(join(tmpdir(), 'video-tools-test-'));
		vi.stubEnv('PATH', directory);
	});
	afterEach(() => {
		vi.unstubAllEnvs();
		rmSync(directory, { recursive: true, force: true });
	});

	const process = () =>
		processVideo(Buffer.from('x'), { compressionQuality: 75, maximumDurationSeconds: 5 });

	it('only blames the file when ffprobe itself rejects it', async () => {
		useFakeTools('exit 1');
		await expect(process()).rejects.toMatchObject({ cause: MEDIA_REJECTED_ERROR_CODE });

		useFakeTools('kill -9 $$');
		await expect(process()).rejects.not.toMatchObject({ cause: MEDIA_REJECTED_ERROR_CODE });
	});

	it('distinguishes missing tools from tools that cannot run', async () => {
		await expect(assertVideoToolsAvailable()).rejects.toThrow('ffmpeg, which was not found');

		useFakeTools('exit 3');
		await expect(assertVideoToolsAvailable()).rejects.toThrow('ffmpeg, which could not be run');

		useFakeTools('exit 0');
		await expect(assertVideoToolsAvailable()).resolves.toBeUndefined();
	});
});

const hasFfmpeg = [FFMPEG_COMMAND, FFPROBE_COMMAND].every(
	(command) => spawnSync(command, ['-version']).status === 0,
);

describe.skipIf(!hasFfmpeg)('processVideo with ffmpeg', () => {
	let directory: string;

	const generate = (name: string, args: string[]) => {
		const path = join(directory, name);
		execFileSync(FFMPEG_COMMAND, ['-loglevel', 'error', '-y', ...args, path]);
		return readFileSync(path);
	};

	const inspect = (buffer: Buffer) => {
		const path = join(directory, 'inspect.mp4');
		writeFileSync(path, buffer);
		return JSON.parse(
			execFileSync(FFPROBE_COMMAND, [
				...['-v', 'error', '-show_streams', '-show_format', '-of', 'json'],
				path,
			]).toString(),
		) as {
			format: { tags?: Record<string, string> };
			streams: { codec_name: string; width?: number; height?: number }[];
		};
	};

	const videoSource = ['-f', 'lavfi', '-i', 'testsrc2=size=321x241:rate=24:duration=2'];
	const audioSource = ['-f', 'lavfi', '-i', 'sine=duration=2'];

	beforeAll(() => {
		directory = mkdtempSync(join(tmpdir(), 'videos-test-'));
	});
	afterAll(() => {
		rmSync(directory, { recursive: true, force: true });
	});

	it('compresses an MP4, strips metadata and renders a matching poster', async () => {
		const input = generate('video.mp4', [
			...videoSource,
			...audioSource,
			...['-c:v', 'libx264', '-crf', '1', '-pix_fmt', 'yuv444p'],
			...['-c:a', 'aac', '-metadata', 'title=secret'],
		]);

		const { video, poster } = await processVideo(input, {
			compressionQuality: 50,
			maximumDurationSeconds: 5,
		});

		expect(video.byteLength).toBeLessThan(input.byteLength);
		const output = inspect(video);
		expect(output.streams.map((stream) => stream.codec_name)).toEqual(['h264', 'aac']);
		expect(output.format.tags?.title).toBeUndefined();
		expect(await sharp(poster).metadata()).toMatchObject({
			width: output.streams[0]?.width,
			height: output.streams[0]?.height,
		});
	});

	it('gives the poster the display shape of a video with non-square pixels', async () => {
		const input = generate('anamorphic.mp4', [
			...['-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=24:duration=1'],
			...['-vf', 'setsar=2/1', '-c:v', 'libx264'],
		]);
		const { poster } = await processVideo(input, {
			compressionQuality: 75,
			maximumDurationSeconds: 5,
		});
		expect(await sharp(poster).metadata()).toMatchObject({ width: 640, height: 240 });
	});

	it('produces smaller files at lower quality', async () => {
		const input = generate('quality.mp4', [...videoSource, '-c:v', 'libx264', '-crf', '1']);
		const [low, high] = await Promise.all(
			[10, 100].map((compressionQuality) =>
				processVideo(input, { compressionQuality, maximumDurationSeconds: 5 }),
			),
		);

		expect(low!.video.byteLength).toBeLessThan(high!.video.byteLength);
	});

	it('rejects audio-only files, even with cover art', async () => {
		generate('cover.png', ['-f', 'lavfi', '-i', 'color=red:size=64x64', '-frames:v', '1']);
		const input = generate('cover.m4a', [
			...audioSource,
			...['-i', join(directory, 'cover.png'), '-map', '0:a', '-map', '1:v'],
			...['-c:a', 'aac', '-c:v', 'png', '-disposition:v:0', 'attached_pic'],
		]);

		await expect(
			processVideo(input, { compressionQuality: 75, maximumDurationSeconds: 5 }),
		).rejects.toThrow('does not contain any video');
	});

	it('handles a single-frame video', async () => {
		const input = generate('single.mp4', [...videoSource, '-frames:v', '1']);
		const { poster } = await processVideo(input, {
			compressionQuality: 75,
			maximumDurationSeconds: 5,
		});
		expect(poster.byteLength).toBeGreaterThan(0);
	});

	it('rejects videos over the length limit', async () => {
		const input = generate('long.mp4', videoSource);
		await expect(
			processVideo(input, { compressionQuality: 75, maximumDurationSeconds: 1 }),
		).rejects.toThrow('maximum length of 1 seconds');
	});

	it('rejects files that are not MP4, including playlists', async () => {
		const playlist = Buffer.from('#EXTM3U\n#EXTINF:1,\nfile:///etc/passwd\n#EXT-X-ENDLIST\n');
		await expect(
			processVideo(playlist, { compressionQuality: 75, maximumDurationSeconds: 5 }),
		).rejects.toMatchObject({ cause: MEDIA_REJECTED_ERROR_CODE });
	});
});
