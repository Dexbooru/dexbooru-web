import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import type { RequestEvent } from '@sveltejs/kit';
import { deleteFriend, findUserByName } from '../../db/actions/user';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import logger from '../../logging/logger';
import { DeleteFriendSchema } from '../request-schemas/friends';

export const handleDeleteFriend = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'api-route',
		DeleteFriendSchema,
		async (data) => {
			const friendUsername = data.pathParams.username;
			const user = event.locals.user;

			try {
				const friendUser = await findUserByName(friendUsername, { id: true });
				if (!friendUser) {
					return createErrorResponse(
						'api-route',
						HttpStatus.NotFound,
						`A user called ${friendUsername} does not exist`,
					);
				}

				const deletedFriend = await deleteFriend(user.id, friendUser.id);
				if (!deletedFriend) {
					return createErrorResponse(
						'api-route',
						HttpStatus.Conflict,
						`There was no relationship between ${user.id} and ${friendUser.id} found`,
					);
				}

				return createSuccessResponse(
					'api-route',
					`Successfully unfriended the user with the id: ${friendUsername}`,
				);
			} catch (error) {
				logger.error(error);

				return createErrorResponse(
					'api-route',
					HttpStatus.InternalServerError,
					'An unexpected error occured while trying to delete the friend',
				);
			}
		},
		true,
	);
};
