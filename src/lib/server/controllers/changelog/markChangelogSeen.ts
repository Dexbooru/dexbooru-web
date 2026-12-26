import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { loadChangelogDocument } from '#lib/server/changelog/load.ts';
import {
	CHANGELOG_SEEN_RATE_LIMIT_KEY_PREFIX,
	CHANGELOG_SEEN_RATE_LIMIT_RULE,
} from '#lib/server/constants/changelog.ts';
import { advanceLastSeenChangelogVersion } from '#lib/server/db/actions/preference.ts';
import redis from '#lib/server/db/redis.ts';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '#lib/server/helpers/controllers.ts';
import logger from '#lib/server/logging/logger.ts';
import {
	consumeRateLimit,
	rateLimitExceededApiResponse,
} from '#lib/server/middleware/rateLimit.ts';
import type { RequestEvent } from '@sveltejs/kit';
import { MarkChangelogSeenSchema } from '../request-schemas/changelog';

export const handleMarkChangelogSeen = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'api-route',
		MarkChangelogSeenSchema,
		async (data) => {
			try {
				const userId = event.locals.user.id;
				const rateLimitResult = await consumeRateLimit(redis, {
					keyPrefix: CHANGELOG_SEEN_RATE_LIMIT_KEY_PREFIX,
					identifier: userId,
					rule: CHANGELOG_SEEN_RATE_LIMIT_RULE,
				});
				if (!rateLimitResult.ok) {
					return rateLimitExceededApiResponse(rateLimitResult.retryAfterSeconds);
				}

				const requestedVersion = data.body.version;
				const document = loadChangelogDocument();
				const knownVersion = document.releases.some(
					(release) => release.version === requestedVersion,
				);
				if (!knownVersion) {
					return createErrorResponse(
						'api-route',
						HttpStatus.BadRequest,
						`Unknown changelog version "${requestedVersion}".`,
					);
				}

				const { lastSeenChangelogVersion, updated } = await advanceLastSeenChangelogVersion(
					userId,
					requestedVersion,
				);

				return createSuccessResponse(
					'api-route',
					updated ? 'Changelog version marked as seen.' : 'Changelog version already acknowledged.',
					{ lastSeenChangelogVersion },
				);
			} catch (error) {
				logger.error('Failed to mark changelog version as seen', error);
				return createErrorResponse(
					'api-route',
					HttpStatus.InternalServerError,
					'An unexpected error occurred while updating changelog read state.',
				);
			}
		},
		true,
	);
};
