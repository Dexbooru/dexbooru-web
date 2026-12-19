import { loadChangelogDocument } from '$lib/server/changelog/load';
import { DEFAULT_CHANGELOG_PAGE_LIMIT } from '$lib/server/constants/changelog';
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
	getAllowedAudiencesForRole,
} from '$lib/shared/helpers/changelog';
import type { TChangelogPageData } from '$lib/shared/types/changelog';
import type { RequestEvent } from '@sveltejs/kit';
import { GetChangelogPageSchema } from '../request-schemas/changelog';

export const handleGetChangelogPage = async (
	event: RequestEvent,
	handlerType: TControllerHandlerVariant = 'page-server-load',
) => {
	return await validateAndHandleRequest(
		event,
		handlerType,
		GetChangelogPageSchema,
		async (data) => {
			try {
				const document = loadChangelogDocument();
				const user =
					event.locals.user.id === NULLABLE_USER.id
						? null
						: await findUserById(event.locals.user.id, PUBLIC_USER_SELECTORS);

				const selectedCategory = data.urlSearchParams.category ?? null;
				const allowedAudiences = getAllowedAudiencesForRole(user?.role);
				const requestedAudience = data.urlSearchParams.audience;
				const selectedAudience =
					requestedAudience && allowedAudiences.includes(requestedAudience)
						? requestedAudience
						: null;

				const limit = DEFAULT_CHANGELOG_PAGE_LIMIT;
				const filteredReleases = filterChangelogReleasesByRole(document.releases, user?.role, {
					category: selectedCategory ?? undefined,
					audience: selectedAudience ?? undefined,
				});

				const totalReleases = filteredReleases.length;
				const totalPages = Math.max(1, Math.ceil(totalReleases / limit));
				const clampedPage = Math.min(data.urlSearchParams.page, totalPages);
				const startIndex = (clampedPage - 1) * limit;
				const releases = filteredReleases.slice(startIndex, startIndex + limit);

				const payload: TChangelogPageData = {
					repositoryUrl: document.repositoryUrl,
					currentVersion: document.releases[0]?.version ?? '0.0.0',
					releases,
					page: clampedPage,
					limit,
					totalReleases,
					totalPages,
					selectedCategory,
					selectedAudience,
					allowedAudiences: [...allowedAudiences],
				};

				return createSuccessResponse(
					handlerType,
					'Successfully fetched changelog page data.',
					payload,
				);
			} catch (error) {
				logger.error('Failed to load changelog page data', error);
				return createErrorResponse(
					handlerType,
					500,
					'An unexpected error occurred while loading the changelog page.',
				);
			}
		},
	);
};
