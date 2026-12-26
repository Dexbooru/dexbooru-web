import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { randomUUID } from 'node:crypto';
import { setInterval } from 'node:timers';
import { building, dev } from '$app/env';
import { ensureApplicationConfigurationLoaded } from '#lib/server/applicationConfiguration/index.ts';
import { REQUEST_ID_HEADER } from '#lib/server/constants/logging.ts';
import { SAUCENAO_INDEX_CATALOG_SYNC_INTERVAL_MS } from '#lib/server/constants/sauceNao.ts';
import { populateAuthenticatedUser } from '#lib/server/helpers/controllers.ts';
import { syncSauceNaoIndexCatalog } from '#lib/server/helpers/sauceNao/indexCatalog.ts';
import logger from '#lib/server/logging/logger.ts';
import {
	getLogContext,
	runOutsideLogContext,
	runWithLogContext,
	type TLogContext,
} from '#lib/server/logging/requestContext.ts';
import { logRequestCompletion } from '#lib/server/logging/requestLog.ts';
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

const withRequestId = (response: Response, requestId: string) => {
	try {
		response.headers.set(REQUEST_ID_HEADER, requestId);
		return response;
	} catch {
		// Responses passed through from `fetch` have immutable headers.
		const mutableResponse = new Response(response.body, response);
		mutableResponse.headers.set(REQUEST_ID_HEADER, requestId);
		return mutableResponse;
	}
};

export const handle: Handle = async ({ event, resolve }) => {
	const startedAt = performance.now();
	const parentRequestId = event.isSubRequest ? getLogContext()?.id : undefined;
	const context: TLogContext = {
		id: parentRequestId ?? randomUUID(),
		method: event.request.method,
		...(event.route.id ? { route: event.route.id } : {}),
	};
	event.locals.requestId = context.id;

	return await runWithLogContext(context, async () => {
		let status: number = HttpStatus.InternalServerError;
		try {
			await runOutsideLogContext(async () => {
				await ensureApplicationConfigurationLoaded();
				await ensureUploadPipelineBootstrapped();
			});
			if (populateAuthenticatedUser(event)) {
				context.userId = event.locals.user.id;
			}

			const response = withRequestId(await resolve(event), context.id);
			status = response.status;
			return response;
		} finally {
			logRequestCompletion(event, status, startedAt);
		}
	});
};

export const handleError: HandleServerError = async ({ kind, error, event }) => {
	if (kind === 'app' || kind === 'framework' || kind === 'validation') {
		return error;
	}

	// SvelteKit can call this after `handle` has exited, when the log context is gone.
	logger.error('Unhandled server error', {
		error,
		requestId: event.locals?.requestId,
		route: event.route?.id,
	});

	return {
		message: dev
			? error instanceof Error
				? error.toString()
				: String(error)
			: 'Internal Server Error',
	};
};
