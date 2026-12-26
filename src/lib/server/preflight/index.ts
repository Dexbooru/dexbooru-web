import { building } from '$app/env';
import { loadApplicationConfiguration } from '../applicationConfiguration/load';
import { assertS3BucketsReachable } from '../aws/actions/s3';
import { assertChangelogReady } from '../changelog/load';
import { assertVideoToolsAvailable } from '../helpers/videos';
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
	const { allowVideoUploads } = await loadApplicationConfiguration();
	if (allowVideoUploads) await assertVideoToolsAvailable();
	logger.info('Startup preflight checks passed');
};
