import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { MAXIMUM_POSTS_PER_PAGE } from '#lib/shared/constants/posts.ts';
import { isModerationRole } from '#lib/shared/helpers/auth/role.ts';
import type { TPageLoadPost, TPost, TPostOrderByColumn } from '#lib/shared/types/posts.ts';
import type { RequestEvent } from '@sveltejs/kit';
import { findAdvancedSearchPosts } from '../../db/actions/post';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import { hydratePostsTagAndArtistEntities } from '../../helpers/postHydration';
import QueryBuilder from '../../helpers/search';
import type { TControllerHandlerVariant } from '../../types/controllers';
import {
	CACHE_TIME_NO_RESULTS_SECONDS,
	CACHE_TIME_RESULTS_SECONDS,
	getCacheKeyAdvanced,
} from '../cache-strategies/search';
import { AdvancedPostSearchResultsSchema } from '../request-schemas/search';
import { withRemoteCache } from '../strategies/withRemoteCache';

export type TSearchResults = {
	posts: Array<TPost | TPageLoadPost>;
	limit: number;
	pageNumber: number;
	orderBy: TPostOrderByColumn;
	ascending: boolean;
};

export async function handleGetAdvancedPostSearchResults(
	event: RequestEvent,
	handlerType: 'page-server-load',
): Promise<TSearchResults>;
export async function handleGetAdvancedPostSearchResults(
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
): Promise<unknown>;
export async function handleGetAdvancedPostSearchResults(
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
) {
	return await validateAndHandleRequest(
		event,
		handlerType,
		AdvancedPostSearchResultsSchema,
		async (data) => {
			const { query, limit, pageNumber, orderBy, ascending } = data.urlSearchParams;
			const finalLimit = handlerType === 'page-server-load' ? MAXIMUM_POSTS_PER_PAGE : limit;
			const includeRejectedPosts = isModerationRole(event.locals.user.role);

			try {
				const cacheKey = getCacheKeyAdvanced(
					query,
					finalLimit,
					pageNumber,
					orderBy,
					ascending,
					includeRejectedPosts,
				);
				const searchResponse = await withRemoteCache<TSearchResults>({
					cacheKey,
					ttlSeconds: CACHE_TIME_RESULTS_SECONDS,
					resolveTtl: (result) =>
						result.posts.length === 0 ? CACHE_TIME_NO_RESULTS_SECONDS : CACHE_TIME_RESULTS_SECONDS,
					compute: async () => {
						const builder = new QueryBuilder({
							rawQuery: query,
							limit: finalLimit,
							orderBy,
							pageNumber,
							ascending,
							handlerType,
							includeRejectedPosts,
						});
						const ormQuery = builder.buildOrmQuery();
						const searchResults = await findAdvancedSearchPosts(ormQuery);

						return {
							posts: hydratePostsTagAndArtistEntities(searchResults),
							limit: finalLimit,
							pageNumber,
							orderBy,
							ascending,
						};
					},
				});

				return createSuccessResponse(
					handlerType,
					'Successfully retrieved search results',
					searchResponse,
				);
			} catch (error) {
				const searchErrorMessage = (error as Error).message;
				return createErrorResponse(
					handlerType,
					HttpStatus.InternalServerError,
					`An unexpected error occured while fetching the search results: ${searchErrorMessage}`,
				);
			}
		},
	);
}
