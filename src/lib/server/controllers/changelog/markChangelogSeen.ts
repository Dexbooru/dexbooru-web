import { loadChangelogDocument } from '$lib/server/changelog/load';
import {
	CHANGELOG_SEEN_RATE_LIMIT_KEY_PREFIX,
	CHANGELOG_SEEN_RATE_LIMIT_RULE,
} from '$lib/server/constants/changelog';
import { findUserPreferences, updateUserPreferences } from '$lib/server/db/actions/preference';
import redis from '$lib/server/db/redis';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '$lib/server/helpers/controllers';
import logger from '$lib/server/logging/logger';
import { consumeRateLimit, rateLimitExceededApiResponse } from '$lib/server/middleware/rateLimit';
import { compareSemver, isValidSemver } from '$lib/shared/helpers/semver';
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
						400,
						`Unknown changelog version "${requestedVersion}".`,
					);
				}

				const currentPreferences = await findUserPreferences(userId);
				const currentLastSeen = currentPreferences.lastSeenChangelogVersion;

				// Monotonic update: never regress lastSeenChangelogVersion if a stale tab submits an older version.
				if (
					currentLastSeen &&
					isValidSemver(currentLastSeen) &&
					compareSemver(requestedVersion, currentLastSeen) <= 0
				) {
					return createSuccessResponse('api-route', 'Changelog version already acknowledged.', {
						lastSeenChangelogVersion: currentLastSeen,
					});
				}

				await updateUserPreferences(userId, {
					lastSeenChangelogVersion: requestedVersion,
				});

				return createSuccessResponse('api-route', 'Changelog version marked as seen.', {
					lastSeenChangelogVersion: requestedVersion,
				});
			} catch (error) {
				logger.error('Failed to mark changelog version as seen', error);
				return createErrorResponse(
					'api-route',
					500,
					'An unexpected error occurred while updating changelog read state.',
				);
			}
		},
		true,
	);
};
