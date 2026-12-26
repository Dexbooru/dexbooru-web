import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { loadChangelogDocument } from '#lib/server/changelog/load.ts';
import { DEFAULT_CHANGELOG_PAGE_LIMIT } from '#lib/server/constants/changelog.ts';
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
	getAllowedAudiencesForRole,
	paginateChangelogReleases,
} from '#lib/shared/helpers/changelog.ts';
import type { TChangelogPageData } from '#lib/shared/types/changelog.ts';
import type { RequestEvent } from '@sveltejs/kit';
import { GetChangelogPageSchema } from '../request-schemas/changelog';

export async function handleGetChangelogPage(
	event: RequestEvent,
	handlerType: 'page-server-load',
): Promise<TChangelogPageData>;
export async function handleGetChangelogPage(
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
): Promise<unknown>;
export async function handleGetChangelogPage(
	event: RequestEvent,
	handlerType: TControllerHandlerVariant = 'page-server-load',
) {
	return await validateAndHandleRequest(
		event,
		handlerType,
		GetChangelogPageSchema,
		async (data) => {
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

				const selectedCategory = data.urlSearchParams.category ?? null;
				const allowedAudiences = getAllowedAudiencesForRole(user?.role);
				const requestedAudience = data.urlSearchParams.audience;
				const selectedAudience =
					requestedAudience && allowedAudiences.includes(requestedAudience)
						? requestedAudience
						: null;

				const filteredReleases = filterChangelogReleasesByRole(document.releases, user?.role, {
					category: selectedCategory ?? undefined,
					audience: selectedAudience ?? undefined,
				});

				const pagination = paginateChangelogReleases(
					filteredReleases,
					data.urlSearchParams.page,
					DEFAULT_CHANGELOG_PAGE_LIMIT,
					{ clampPage: true },
				);

				const payload: TChangelogPageData = {
					repositoryUrl: document.repositoryUrl,
					currentVersion,
					...pagination,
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
					HttpStatus.InternalServerError,
					'An unexpected error occurred while loading the changelog page.',
				);
			}
		},
	);
}
