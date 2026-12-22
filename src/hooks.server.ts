import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { setInterval } from 'node:timers';
import { building, dev } from '$app/env';
import { ensureApplicationConfigurationLoaded } from '#lib/server/applicationConfiguration/index.ts';
import { SAUCENAO_INDEX_CATALOG_SYNC_INTERVAL_MS } from '#lib/server/constants/sauceNao.ts';
import { populateAuthenticatedUser } from '#lib/server/helpers/controllers.ts';
import { syncSauceNaoIndexCatalog } from '#lib/server/helpers/sauceNao/indexCatalog.ts';
import logger from '#lib/server/logging/logger.ts';
import { runStartupPreflightChecks } from '#lib/server/preflight/index.ts';
import { ensureUploadPipelineBootstrapped } from '#lib/server/uploads/bootstrap.ts';

const syncSauceNaoIndexCatalogInBackground = () => {
	void syncSauceNaoIndexCatalog().catch((error) => {
		logger.error('Could not sync SauceNAO index catalog.', error);
	});
};

export const init: ServerInit = async () => {
	if (building) return;
	await runStartupPreflightChecks();
	syncSauceNaoIndexCatalogInBackground();
	const timer = setInterval(
		syncSauceNaoIndexCatalogInBackground,
		SAUCENAO_INDEX_CATALOG_SYNC_INTERVAL_MS,
	);
	timer.unref();
};

export const handle: Handle = async ({ event, resolve }) => {
	logger.info(event);

	await ensureApplicationConfigurationLoaded();
	await ensureUploadPipelineBootstrapped();
	populateAuthenticatedUser(event);
	return await resolve(event);
};

export const handleError: HandleServerError = async ({ kind, error }) => {
	if (kind === 'app' || kind === 'framework' || kind === 'validation') {
		return error;
	}

	logger.error(error instanceof Error ? (error.stack ?? error.message) : String(error));

	return {
		message: dev
			? error instanceof Error
				? error.toString()
				: String(error)
			: 'Internal Server Error',
	};
};
