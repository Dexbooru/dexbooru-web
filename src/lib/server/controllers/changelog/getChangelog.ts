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
import {
	filterChangelogReleasesByRole,
	paginateChangelogReleases,
} from '$lib/shared/helpers/changelog';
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
			const currentVersion = document.releases[0]?.version;
			if (!currentVersion) {
				logger.error('Changelog document contains no releases.');
				return createErrorResponse(handlerType, 500, 'Changelog document contains no releases.');
			}

			const user =
				event.locals.user.id === NULLABLE_USER.id
					? null
					: await findUserById(event.locals.user.id, PUBLIC_USER_SELECTORS);

			const filteredReleases = filterChangelogReleasesByRole(document.releases, user?.role, {
				category: data.urlSearchParams.category,
				audience: data.urlSearchParams.audience,
			});

			const pagination = paginateChangelogReleases(
				filteredReleases,
				data.urlSearchParams.page,
				data.urlSearchParams.limit,
			);

			const payload: TChangelogPaginatedResponse = {
				repositoryUrl: document.repositoryUrl,
				currentVersion,
				...pagination,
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
