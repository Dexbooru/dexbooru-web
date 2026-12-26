import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import type { PostModerationStatus } from '#generated/prisma/client.ts';
import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
import { MAXIMUM_POSTS_PER_PAGE } from '#lib/shared/constants/posts.ts';
import { isModerationRole } from '#lib/shared/helpers/auth/role.ts';
import type { TPostOrderByColumn, TPostPaginationData } from '#lib/shared/types/posts.ts';
import { redirect, type RequestEvent } from '@sveltejs/kit';
import { PAGE_SERVER_LOAD_POST_SELECTORS, PUBLIC_POST_SELECTORS } from '../../constants/posts';
import { findPostsByAuthorId, findPostsByPage } from '../../db/actions/post';
import { findLikedPostsByAuthorId } from '../../db/actions/user';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import { hydratePostsTagAndArtistEntities } from '../../helpers/postHydration';
import logger from '../../logging/logger';
import type { TControllerHandlerVariant, TPostFetchCategory } from '../../types/controllers';
import {
	CACHE_TIME_GENERAL_POSTS,
	getCacheKeyForIndividualPostKeys,
	getCacheKeyWithPostCategory,
} from '../cache-strategies/posts';
import { GetPostsSchema } from '../request-schemas/posts';
import { withRemoteCache } from '../strategies/withRemoteCache';

export async function handleGetPosts(
	event: RequestEvent,
	handlerType: 'page-server-load',
	overrideCategory?: TPostFetchCategory,
): Promise<TPostPaginationData>;
export async function handleGetPosts(
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
	overrideCategory?: TPostFetchCategory,
): Promise<unknown>;
export async function handleGetPosts(
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
	overrideCategory?: TPostFetchCategory,
) {
	return await validateAndHandleRequest(event, handlerType, GetPostsSchema, async (data) => {
		const category = overrideCategory ?? data.urlSearchParams.category;
		const { ascending, orderBy, pageNumber, userId } = data.urlSearchParams;
		const user = event.locals.user;

		if (user.id === NULLABLE_USER.id && ['uploaded', 'liked'].includes(category)) {
			redirect(HttpStatus.Found, '/');
		}

		const cacheUserId =
			category === 'liked' ? user.id : category === 'uploaded' ? (userId ?? user.id) : null;

		const cacheKey = getCacheKeyWithPostCategory(
			category,
			pageNumber,
			orderBy as TPostOrderByColumn,
			ascending,
			cacheUserId,
		);

		try {
			const responseData = await withRemoteCache<TPostPaginationData<{ id: string }>>({
				cacheKey,
				ttlSeconds: CACHE_TIME_GENERAL_POSTS,
				getAssociateKeys: (data) =>
					data.posts.map((post) => getCacheKeyForIndividualPostKeys(post.id)),
				compute: async () => {
					const selectors =
						handlerType === 'page-server-load'
							? PAGE_SERVER_LOAD_POST_SELECTORS
							: PUBLIC_POST_SELECTORS;

					let posts: Awaited<ReturnType<typeof findPostsByPage<typeof selectors>>> = [];
					switch (category) {
						case 'general':
							posts = await findPostsByPage(
								pageNumber,
								MAXIMUM_POSTS_PER_PAGE,
								orderBy as TPostOrderByColumn,
								ascending,
								selectors,
							);
							break;
						case 'liked':
							posts = await findLikedPostsByAuthorId(
								pageNumber,
								MAXIMUM_POSTS_PER_PAGE,
								user.id,
								orderBy as TPostOrderByColumn,
								ascending,
								selectors,
							);
							break;
						case 'uploaded': {
							const targetUserId = userId ?? user.id;
							const moderationStatuses: PostModerationStatus[] =
								user.id !== NULLABLE_USER.id &&
								(user.id === targetUserId || isModerationRole(user.role))
									? ['PENDING', 'APPROVED', 'REJECTED']
									: ['PENDING', 'APPROVED'];

							posts = await findPostsByAuthorId(
								pageNumber,
								MAXIMUM_POSTS_PER_PAGE,
								targetUserId,
								orderBy as TPostOrderByColumn,
								ascending,
								selectors,
								moderationStatuses,
							);
							break;
						}
					}

					return {
						posts: hydratePostsTagAndArtistEntities(posts),
						pageNumber,
						ascending,
						orderBy: orderBy as TPostOrderByColumn,
					};
				},
			});

			return createSuccessResponse(
				handlerType,
				'Successfully fetched paginated posts',
				responseData,
			);
		} catch (error) {
			logger.error(error);

			const errorResponse = createErrorResponse(
				handlerType,
				HttpStatus.InternalServerError,
				'An unexpected error occurred while fetching the posts',
			);
			if (handlerType === 'page-server-load') {
				throw errorResponse;
			}

			return errorResponse;
		}
	});
}
