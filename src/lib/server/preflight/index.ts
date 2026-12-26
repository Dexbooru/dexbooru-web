import { building } from '$app/env';
import { assertS3BucketsReachable } from '../aws/actions/s3';
import { assertChangelogReady } from '../changelog/load';
import { FFMPEG_COMMAND, FFPROBE_COMMAND } from '../constants/videos';
import { areVideoToolsAvailable } from '../helpers/videos';
import logger from '../logging/logger';
import { assertWorkerModulesReady } from '../workers/workerModules';

const shouldSkipStartupPreflight = (): boolean => {
	if (building) return true;
	if (process.env.VITEST) return true;
	return false;
};

export const runStartupPreflightChecks = async (): Promise<void> => {
	if (shouldSkipStartupPreflight()) {
		logger.info('Skipping startup preflight checks', {
			building,
			vitest: Boolean(process.env.VITEST),
		});
		return;
	}

	logger.info('Running startup preflight checks');
	await assertS3BucketsReachable();
	await assertWorkerModulesReady();
	assertChangelogReady();
	if (!(await areVideoToolsAvailable())) {
		logger.warn(
			`${FFMPEG_COMMAND} and ${FFPROBE_COMMAND} were not found on PATH. MP4 uploads will fail.`,
		);
	}
	logger.info('Startup preflight checks passed');
};
