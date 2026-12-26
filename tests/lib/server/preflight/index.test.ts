import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { loadApplicationConfiguration, assertVideoToolsAvailable } = vi.hoisted(() => ({
	loadApplicationConfiguration: vi.fn(),
	assertVideoToolsAvailable: vi.fn(),
}));

vi.mock('$app/env', () => ({ building: false }));
vi.mock('#lib/server/applicationConfiguration/load.ts', () => ({ loadApplicationConfiguration }));
vi.mock('#lib/server/helpers/videos.ts', () => ({ assertVideoToolsAvailable }));
vi.mock('#lib/server/aws/actions/s3.ts', () => ({ assertS3BucketsReachable: vi.fn() }));
vi.mock('#lib/server/changelog/load.ts', () => ({ assertChangelogReady: vi.fn() }));
vi.mock('#lib/server/workers/workerModules.ts', () => ({ assertWorkerModulesReady: vi.fn() }));

import { runStartupPreflightChecks } from '#lib/server/preflight/index.ts';

describe('runStartupPreflightChecks video tools', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubEnv('VITEST', '');
		assertVideoToolsAvailable.mockRejectedValue(new Error('missing tools'));
	});

	afterEach(() => vi.unstubAllEnvs());

	it('fails startup when video uploads are on and the tools are missing', async () => {
		loadApplicationConfiguration.mockResolvedValue({ allowVideoUploads: true });
		await expect(runStartupPreflightChecks()).rejects.toThrow('missing tools');
	});

	it('skips the check when video uploads are off', async () => {
		loadApplicationConfiguration.mockResolvedValue({ allowVideoUploads: false });
		await expect(runStartupPreflightChecks()).resolves.toBeUndefined();
		expect(assertVideoToolsAvailable).not.toHaveBeenCalled();
	});
});
