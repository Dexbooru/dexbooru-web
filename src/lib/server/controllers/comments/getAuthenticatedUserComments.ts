import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { getApplicationConfiguration } from '#lib/server/applicationConfiguration/index.ts';
import type { RequestEvent } from '@sveltejs/kit';
import { GENERAL_COMMENTS_SELECTORS } from '../../constants/comments';
import { findCommentsByAuthorId } from '../../db/actions/comment';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import logger from '../../logging/logger';
import type { TControllerHandlerVariant } from '../../types/controllers';
import type { TCommentPaginationData } from '#lib/shared/types/comments.ts';
import { GeneralCommentsSchema } from '../request-schemas/comments';

export async function handleGetAuthenticatedUserComments(
	event: RequestEvent,
	handlerType: 'page-server-load',
): Promise<TCommentPaginationData>;
export async function handleGetAuthenticatedUserComments(
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
): Promise<unknown>;
export async function handleGetAuthenticatedUserComments(
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
) {
	return await validateAndHandleRequest(
		event,
		handlerType,
		GeneralCommentsSchema,
		async (data) => {
			const user = event.locals.user;
			const { orderBy, pageNumber } = data.urlSearchParams;
			const { maximumCommentsPerPage } = await getApplicationConfiguration();

			try {
				const comments = await findCommentsByAuthorId(
					user.id,
					pageNumber,
					maximumCommentsPerPage,
					orderBy,
					GENERAL_COMMENTS_SELECTORS,
				);

				const responseData = {
					comments,
					pageNumber,
					orderBy,
					ascending: false,
				};

				return createSuccessResponse(handlerType, 'Comments fetched successfully', responseData);
			} catch (error) {
				logger.error(error);

				return createErrorResponse(
					handlerType,
					HttpStatus.InternalServerError,
					"An unexpected error occurred while fetching authenticated user's the comments",
				);
			}
		},
		true,
	);
}
