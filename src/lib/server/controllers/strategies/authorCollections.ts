import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
import type { TCollectionPaginationData } from '#lib/shared/types/collections.ts';
import { isRedirect, redirect, type RequestEvent } from '@sveltejs/kit';
import { PUBLIC_POST_COLLECTION_SELECTORS } from '../../constants/collections';
import { findCollectionsByAuthorId } from '../../db/actions/collection';
import { findUserByName } from '../../db/actions/user';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import logger from '../../logging/logger';
import type { TControllerHandlerVariant } from '../../types/controllers';
import {
	CACHE_TIME_AUTHOR_COLLECTIONS,
	getCacheKeyForAuthorCollections,
	getCacheKeyForIndividualCollectionKeys,
} from '../cache-strategies/collections';
import {
	GetAuthenticatedUserCollectionsSchema,
	GetUserCollectionsSchema,
} from '../request-schemas/collections';
import { withRemoteCache } from './withRemoteCache';

type TAuthorCollectionsResult = TCollectionPaginationData | { notFoundUsername: string };

const isNotFoundResult = (
	result: TAuthorCollectionsResult,
): result is { notFoundUsername: string } => {
	return 'notFoundUsername' in result;
};

const loadAuthorCollections = async (
	authorCacheKey: string,
	pageNumber: number,
	orderBy: TCollectionPaginationData['orderBy'],
	ascending: boolean,
	resolveAuthorId: () => Promise<string | null>,
): Promise<TAuthorCollectionsResult> => {
	const cacheKey = getCacheKeyForAuthorCollections(authorCacheKey, orderBy, ascending, pageNumber);

	return await withRemoteCache({
		cacheKey,
		ttlSeconds: CACHE_TIME_AUTHOR_COLLECTIONS,
		shouldCache: (result) => !isNotFoundResult(result),
		getAssociateKeys: (result) => {
			if (isNotFoundResult(result)) return [];
			return result.collections.map((collection) =>
				getCacheKeyForIndividualCollectionKeys(collection.id),
			);
		},
		compute: async () => {
			const authorId = await resolveAuthorId();
			if (!authorId) {
				return { notFoundUsername: authorCacheKey };
			}

			const userCollections = await findCollectionsByAuthorId(
				authorId,
				pageNumber,
				ascending,
				orderBy,
				PUBLIC_POST_COLLECTION_SELECTORS,
			);

			return {
				collections: userCollections,
				pageNumber,
				ascending,
				orderBy,
			};
		},
	});
};

export async function handleGetUserCollections(
	event: RequestEvent,
	handlerType: 'page-server-load',
): Promise<TCollectionPaginationData>;
export async function handleGetUserCollections(
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
): Promise<unknown>;
export async function handleGetUserCollections(
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
) {
	return await validateAndHandleRequest(
		event,
		handlerType,
		GetUserCollectionsSchema,
		async (data) => {
			const username = data.pathParams.username;
			const { pageNumber, orderBy, ascending } = data.urlSearchParams;

			try {
				const finalResponseData = await loadAuthorCollections(
					username,
					pageNumber,
					orderBy,
					ascending,
					async () => {
						const user = await findUserByName(username, { id: true });
						return user?.id ?? null;
					},
				);

				if (isNotFoundResult(finalResponseData)) {
					return createErrorResponse(
						handlerType,
						HttpStatus.NotFound,
						`A username called ${username} does not exist`,
					);
				}

				return createSuccessResponse(
					handlerType,
					'Successfully fetched user collections',
					finalResponseData,
				);
			} catch (error) {
				logger.error(error);

				return createErrorResponse(
					handlerType,
					HttpStatus.InternalServerError,
					'An unexpected error while fetching the user collections',
				);
			}
		},
	);
}

export async function handleGetAuthenticatedUserCollections(
	event: RequestEvent,
): Promise<TCollectionPaginationData>;
export async function handleGetAuthenticatedUserCollections(event: RequestEvent) {
	return await validateAndHandleRequest(
		event,
		'page-server-load',
		GetAuthenticatedUserCollectionsSchema,
		async (data) => {
			const user = event.locals.user;
			const { pageNumber, orderBy, ascending } = data.urlSearchParams;

			try {
				if (user.id === NULLABLE_USER.id) {
					redirect(HttpStatus.Found, '/');
				}

				const finalResponseData = await loadAuthorCollections(
					user.id,
					pageNumber,
					orderBy,
					ascending,
					async () => user.id,
				);

				if (isNotFoundResult(finalResponseData)) {
					return createErrorResponse(
						'page-server-load',
						HttpStatus.NotFound,
						`A username called ${user.id} does not exist`,
					);
				}

				return createSuccessResponse(
					'page-server-load',
					'Successfully fetched user collections',
					finalResponseData,
				);
			} catch (error) {
				if (isRedirect(error)) throw error;

				logger.error(error);

				return createErrorResponse(
					'page-server-load',
					HttpStatus.InternalServerError,
					'An unexpected error occured while fetching the user collections',
				);
			}
		},
	);
}
