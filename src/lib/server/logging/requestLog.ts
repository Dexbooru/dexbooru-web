import type { RequestEvent } from '@sveltejs/kit';
import { LOG_SAFE_QUERY_PARAMS } from '../constants/logging';
import logger from './logger';

const pickSafeQueryParams = (searchParams: URLSearchParams) =>
	Object.fromEntries(
		LOG_SAFE_QUERY_PARAMS.flatMap((key) => {
			const value = searchParams.get(key);
			return value === null ? [] : [[key, value]];
		}),
	);

const resolveLevel = (status: number) => {
	if (status >= 500) return 'error';
	return status >= 400 ? 'warn' : 'info';
};

export const logRequestCompletion = (event: RequestEvent, status: number, startedAt: number) => {
	const target = event.route.id ?? event.url.pathname;
	const query = pickSafeQueryParams(event.url.searchParams);

	logger[resolveLevel(status)](`${event.request.method} ${target} ${status}`, {
		status,
		durationMs: Math.round(performance.now() - startedAt),
		...(Object.keys(event.params).length > 0 ? { params: event.params } : {}),
		...(Object.keys(query).length > 0 ? { query } : {}),
	});
};
