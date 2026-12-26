import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import type { RequestEvent } from '@sveltejs/kit';
import { createFriendRequest } from '../../db/actions/friend';
import { findUserByName } from '../../db/actions/user';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import logger from '../../logging/logger';
import { CreateFriendRequestSchema } from '../request-schemas/friends';
import friendInvitePublisher, {
	FriendInvitePublisher,
} from '../../rabbitmq/publishers/friendInvite';

export const handleSendFriendRequest = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'api-route',
		CreateFriendRequestSchema,
		async (data) => {
			const receiverUsername = data.pathParams.username;
			const user = event.locals.user;

			try {
				const receiverUser = await findUserByName(receiverUsername, { username: true, id: true });
				if (!receiverUser) {
					return createErrorResponse(
						'api-route',
						HttpStatus.NotFound,
						`A user called ${receiverUsername} does not exist`,
					);
				}

				if (user.id === receiverUser.id) {
					return createErrorResponse(
						'api-route',
						HttpStatus.Conflict,
						'You cannot send a friend request to yourself',
					);
				}

				const newFriendRequest = await createFriendRequest(user.id, receiverUser.id);

				const routingKey = FriendInvitePublisher.buildRoutingKey(receiverUser.id, 'SENT');
				friendInvitePublisher
					.publish(routingKey, { ...newFriendRequest, status: 'SENT' as const })
					.catch((err) => logger.error('Failed to publish friend invite SENT event', err));

				return createSuccessResponse(
					'api-route',
					`Successfully sent the friend request to ${receiverUsername}`,
					{ friendRequest: newFriendRequest },
					HttpStatus.Created,
				);
			} catch (error) {
				logger.error(error);

				return createErrorResponse(
					'api-route',
					HttpStatus.InternalServerError,
					'An unexpected error occured while trying to send the friend request',
				);
			}
		},
		true,
	);
};
