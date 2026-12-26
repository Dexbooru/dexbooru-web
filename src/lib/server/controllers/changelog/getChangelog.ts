import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { loadChangelogDocument } from '#lib/server/changelog/load.ts';
import { PUBLIC_USER_SELECTORS } from '#lib/server/constants/users.ts';
import { findUserById } from '#lib/server/db/actions/user.ts';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '#lib/server/helpers/controllers.ts';
import logger from '#lib/server/logging/logger.ts';
import type { TControllerHandlerVariant } from '#lib/server/types/controllers.ts';
import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
import {
	filterChangelogReleasesByRole,
	paginateChangelogReleases,
} from '#lib/shared/helpers/changelog.ts';
import type { TChangelogPaginatedResponse } from '#lib/shared/types/changelog.ts';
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
				return createErrorResponse(
					handlerType,
					HttpStatus.InternalServerError,
					'Changelog document contains no releases.',
				);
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
				HttpStatus.InternalServerError,
				'An unexpected error occurred while fetching changelog releases.',
			);
		}
	});
};
