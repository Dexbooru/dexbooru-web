import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { NULLABLE_USER, NULLABLE_USER_USER_PREFERENCES } from '#lib/shared/constants/auth.ts';
import { isModerationRole } from '#lib/shared/helpers/auth/role.ts';
import { isHttpError, type RequestEvent } from '@sveltejs/kit';
import { POST_DETAIL_SELECTORS, SIMILARITY_RESULT_SELECTORS } from '../../constants/posts';
import {
	findPostById,
	findPostByIdWithUpdatedViewCount,
	findSimilarPosts,
	hasUserLikedPost,
} from '../../db/actions/post';
import { findUserPreferences } from '../../db/actions/preference';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import {
	assignTagAndArtistEntities,
	hydratePostsTagAndArtistEntities,
	type THydratedPostLabels,
} from '../../helpers/postHydration';
import logger from '../../logging/logger';
import type { TControllerHandlerVariant } from '../../types/controllers';
import type { TPostDetailPageData } from '#lib/shared/types/posts.ts';
import type { PostDetailPayload, SimilarityResultPayload } from '../../constants/posts';
import {
	CACHE_TIME_INDIVIDUAL_POST_FOUND,
	CACHE_TIME_INDIVIDUAL_POST_NOT_FOUND,
	CACHE_TIME_INDIVIDUAL_POST_SIMILARITY,
	getCacheKeyForIndividualPost,
	getCacheKeyForIndividualPostKeys,
	getCacheKeyForPostSimilarity,
} from '../cache-strategies/posts';
import { GetPostSchema } from '../request-schemas/posts';
import { withRemoteCache } from '../strategies/withRemoteCache';
import { throwPostNotFoundError } from './helpers';

type THydratedPostDetail = PostDetailPayload & THydratedPostLabels;
type THydratedSimilarPost = SimilarityResultPayload & THydratedPostLabels;

type TLegacyCachedPostPayload = {
	post: THydratedPostDetail;
	similarPosts?: THydratedSimilarPost[];
	similarities?: Record<string, number>;
};

type TPrivilegedPostPayload = {
	privilegedPost: THydratedPostDetail;
};

type TCachedIndividualPost =
	THydratedPostDetail | TLegacyCachedPostPayload | TPrivilegedPostPayload | { notFound: true };

const isNotFoundCacheEntry = (value: TCachedIndividualPost): value is { notFound: true } => {
	return 'notFound' in value && value.notFound === true;
};

const isPrivilegedPostPayload = (value: TCachedIndividualPost): value is TPrivilegedPostPayload => {
	return 'privilegedPost' in value;
};

const isLegacyCachedPostPayload = (
	value: TCachedIndividualPost,
): value is TLegacyCachedPostPayload => {
	return (
		!isNotFoundCacheEntry(value) &&
		!isPrivilegedPostPayload(value) &&
		'post' in value &&
		typeof value.post === 'object' &&
		value.post !== null &&
		'tagString' in value.post
	);
};

const resolvePostFromCacheEntry = (value: TCachedIndividualPost): THydratedPostDetail | null => {
	if (isNotFoundCacheEntry(value)) return null;
	if (isPrivilegedPostPayload(value)) return value.privilegedPost;
	if (isLegacyCachedPostPayload(value)) return value.post;
	return value;
};

const loadPostForRequest = async (
	postId: string,
	handlerType: TControllerHandlerVariant,
	user: RequestEvent['locals']['user'],
): Promise<{ post: PostDetailPayload | null; isPrivileged: boolean }> => {
	const isModerator = user.id !== NULLABLE_USER.id && isModerationRole(user.role);

	let post =
		handlerType === 'api-route'
			? await findPostById(postId, POST_DETAIL_SELECTORS)
			: await findPostByIdWithUpdatedViewCount(postId, POST_DETAIL_SELECTORS);

	if (post) {
		return { post, isPrivileged: false };
	}

	if (user.id !== NULLABLE_USER.id) {
		const rejectedPost = await findPostById(postId, { authorId: true }, [
			'PENDING',
			'APPROVED',
			'REJECTED',
		]);
		if (rejectedPost && (isModerator || rejectedPost.authorId === user.id)) {
			post =
				handlerType === 'api-route'
					? await findPostById(postId, POST_DETAIL_SELECTORS, ['PENDING', 'APPROVED', 'REJECTED'])
					: await findPostByIdWithUpdatedViewCount(postId, POST_DETAIL_SELECTORS, [
							'PENDING',
							'APPROVED',
							'REJECTED',
						]);
			return { post, isPrivileged: true };
		}
	}

	return { post: null, isPrivileged: false };
};

export async function handleGetPost(
	event: RequestEvent,
	handlerType: 'page-server-load',
): Promise<TPostDetailPageData>;
export async function handleGetPost(
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
): Promise<unknown>;
export async function handleGetPost(event: RequestEvent, handlerType: TControllerHandlerVariant) {
	return await validateAndHandleRequest(event, handlerType, GetPostSchema, async (data) => {
		const postId = data.pathParams.postId;
		const uploadedSuccessfully = data.urlSearchParams.uploadedSuccessfully === 'true';
		const user = event.locals.user;
		const cacheKey = getCacheKeyForIndividualPost(postId);

		try {
			const cachedResult = await withRemoteCache<TCachedIndividualPost>({
				cacheKey,
				ttlSeconds: CACHE_TIME_INDIVIDUAL_POST_FOUND,
				shouldCache: (value) => !isPrivilegedPostPayload(value),
				resolveTtl: (value) =>
					isNotFoundCacheEntry(value)
						? CACHE_TIME_INDIVIDUAL_POST_NOT_FOUND
						: CACHE_TIME_INDIVIDUAL_POST_FOUND,
				compute: async () => {
					const { post: loadedPost, isPrivileged } = await loadPostForRequest(
						postId,
						handlerType,
						user,
					);
					if (!loadedPost) {
						return { notFound: true as const };
					}

					const hydratedPost = assignTagAndArtistEntities(loadedPost);
					if (isPrivileged) {
						return { privilegedPost: hydratedPost };
					}
					return hydratedPost;
				},
			});

			if (isNotFoundCacheEntry(cachedResult)) {
				return throwPostNotFoundError(handlerType, postId);
			}

			const cachedPost = resolvePostFromCacheEntry(cachedResult);
			if (!cachedPost) {
				return throwPostNotFoundError(handlerType, postId);
			}

			const post = assignTagAndArtistEntities(cachedPost);

			if (handlerType === 'api-route') {
				return createSuccessResponse(
					handlerType,
					`Successfully fetched post with id: ${postId}`,
					post,
				);
			}

			const userPreferences =
				user.id === NULLABLE_USER.id
					? NULLABLE_USER_USER_PREFERENCES
					: await findUserPreferences(user.id);

			const similarityCacheKey = getCacheKeyForPostSimilarity(
				post.id,
				user.id === NULLABLE_USER.id ? null : user.id,
				{
					browseInSafeMode: userPreferences.browseInSafeMode,
					blacklistedTags: userPreferences.blacklistedTags,
					blacklistedArtists: userPreferences.blacklistedArtists,
				},
			);
			const cachedSimilarity = await withRemoteCache<{
				similarPosts: THydratedSimilarPost[];
				similarities: Record<string, number>;
			}>({
				cacheKey: similarityCacheKey,
				ttlSeconds: CACHE_TIME_INDIVIDUAL_POST_SIMILARITY,
				getAssociateKeys: (computed) => [
					getCacheKeyForIndividualPostKeys(post.id),
					...computed.similarPosts.map((similarPost) =>
						getCacheKeyForIndividualPostKeys(similarPost.id),
					),
				],
				compute: async () => {
					const { posts: similarPosts, similarities } = await findSimilarPosts({
						postId: post.id,
						tagString: post.tagString,
						artistString: post.artistString,
						isNsfw: post.isNsfw,
						sources: post.sources,
						preferences: {
							browseInSafeMode: userPreferences.browseInSafeMode,
							blacklistedTags: userPreferences.blacklistedTags,
							blacklistedArtists: userPreferences.blacklistedArtists,
						},
						selectors: SIMILARITY_RESULT_SELECTORS,
					});
					return {
						similarPosts: hydratePostsTagAndArtistEntities(similarPosts),
						similarities,
					};
				},
			});

			const hasLikedPost =
				user.id !== NULLABLE_USER.id ? await hasUserLikedPost(user.id, post.id) : false;
			const finalData = {
				post,
				similarPosts: cachedSimilarity.similarPosts.map((similarPost) =>
					assignTagAndArtistEntities(similarPost),
				),
				similarities: cachedSimilarity.similarities,
				uploadedSuccessfully,
				hasLikedPost,
			};

			return createSuccessResponse(
				handlerType,
				`Successfully fetched post with id: ${postId}`,
				finalData,
			);
		} catch (error) {
			if (isHttpError(error)) throw error;

			logger.error(error);

			const errorResponse = createErrorResponse(
				handlerType,
				HttpStatus.InternalServerError,
				'An error occurred while fetching the post',
			);
			if (handlerType === 'page-server-load') throw errorResponse;

			return errorResponse;
		}
	});
}
