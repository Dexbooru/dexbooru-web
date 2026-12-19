import { loadChangelogDocument } from '$lib/server/changelog/load';
import { PUBLIC_USER_SELECTORS } from '$lib/server/constants/users';
import { findUserById } from '$lib/server/db/actions/user';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '$lib/server/helpers/controllers';
import logger from '$lib/server/logging/logger';
import type { TControllerHandlerVariant } from '$lib/server/types/controllers';
import { NULLABLE_USER } from '$lib/shared/constants/auth';
import { filterChangelogReleasesByRole } from '$lib/shared/helpers/changelog';
import type { TChangelogPaginatedResponse } from '$lib/shared/types/changelog';
import type { RequestEvent } from '@sveltejs/kit';
import { GetChangelogSchema } from '../request-schemas/changelog';

export const handleGetChangelog = async (
	event: RequestEvent,
	handlerType: TControllerHandlerVariant = 'api-route',
) => {
	return await validateAndHandleRequest(event, handlerType, GetChangelogSchema, async (data) => {
		try {
			const document = loadChangelogDocument();
			const user =
				event.locals.user.id === NULLABLE_USER.id
					? null
					: await findUserById(event.locals.user.id, PUBLIC_USER_SELECTORS);

			const filteredReleases = filterChangelogReleasesByRole(document.releases, user?.role, {
				category: data.urlSearchParams.category,
				audience: data.urlSearchParams.audience,
			});

			const { page, limit } = data.urlSearchParams;
			const totalReleases = filteredReleases.length;
			const totalPages = Math.max(1, Math.ceil(totalReleases / limit));
			const startIndex = (page - 1) * limit;
			const releases = filteredReleases.slice(startIndex, startIndex + limit);

			const payload: TChangelogPaginatedResponse = {
				repositoryUrl: document.repositoryUrl,
				currentVersion: document.releases[0]?.version ?? '0.0.0',
				releases,
				page,
				limit,
				totalReleases,
				totalPages,
			};

			return createSuccessResponse(
				handlerType,
				'Successfully fetched changelog releases.',
				payload,
			);
		} catch (error) {
			logger.error('Failed to fetch changelog releases', error);
			return createErrorResponse(
				handlerType,
				500,
				'An unexpected error occurred while fetching changelog releases.',
			);
		}
	});
};
