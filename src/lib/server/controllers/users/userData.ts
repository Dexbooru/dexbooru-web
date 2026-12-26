import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
import { UUID_REGEX } from '#lib/shared/constants/search.ts';
import type { LinkedUserAccount } from '#generated/prisma/client.ts';
import type { TFriendStatus } from '#lib/shared/types/friends.ts';
import type { TUserStatistics, TVisibleUserProfile } from '#lib/shared/types/users.ts';
import {
	findUserById,
	findUserByName,
	findUserSelf,
	getUserStatistics,
	checkIfUsersAreFriends,
} from '../../db/actions/user';
import { checkIfUserIsFriended } from '../../db/actions/friend';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import { USER_PROFILE_SELECTORS } from '../../constants/users';
import logger from '../../logging/logger';
import type { TControllerHandlerVariant } from '../../types/controllers';
import { GetUserSchema } from '../request-schemas/users';
import type { RequestEvent } from '@sveltejs/kit';

export const handleGetSelfData = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'api-route',
		{},
		async (_) => {
			try {
				const user = await findUserSelf(event.locals.user.id);
				if (!user) {
					return createErrorResponse(
						'api-route',
						HttpStatus.NotFound,
						`A user with the id: ${event.locals.user.id} does not exist`,
					);
				}

				return createSuccessResponse('api-route', 'Successfully fetched the user data', { user });
			} catch (error) {
				logger.error(error);

				return createErrorResponse(
					'api-route',
					HttpStatus.InternalServerError,
					'An unexpected error occured while trying to fetch the user data',
				);
			}
		},
		true,
	);
};

export async function handleGetUser(
	event: RequestEvent,
	handlerType: 'page-server-load',
): Promise<{
	targetUser: TVisibleUserProfile;
	friendStatus: TFriendStatus;
	userStatistics: TUserStatistics;
	linkedAccounts: LinkedUserAccount[];
}>;
export async function handleGetUser(
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
): Promise<unknown>;
export async function handleGetUser(event: RequestEvent, handlerType: TControllerHandlerVariant) {
	return await validateAndHandleRequest(event, handlerType, GetUserSchema, async (data) => {
		const user = event.locals.user;
		const targetUsername = data.pathParams.username;

		try {
			let friendStatus: TFriendStatus = 'not-friends';

			const dbFinderFn = UUID_REGEX.test(targetUsername) ? findUserById : findUserByName;

			const targetUser = await dbFinderFn(targetUsername, USER_PROFILE_SELECTORS);

			if (!targetUser) {
				const errorResponse = createErrorResponse(
					handlerType,
					HttpStatus.NotFound,
					`A user named ${targetUsername} does not exist!`,
				);
				if (handlerType === 'page-server-load') throw errorResponse;

				return errorResponse;
			}

			const visibleTargetUser =
				targetUser.id !== user.id
					? (({ email: _email, updatedAt: _updatedAt, ...rest }) => rest)(targetUser)
					: targetUser;

			const isSelf = event.locals.user.id === targetUser.id;
			const linkedAccounts = (targetUser.linkedAccounts ?? []).filter(
				(account) => isSelf || account.isPublic,
			);

			const friendRequestPending =
				user.id !== NULLABLE_USER.id
					? await checkIfUserIsFriended(user.id, targetUser.id ?? '')
					: false;
			if (friendRequestPending) {
				friendStatus = 'request-pending';
			} else {
				const areFriends =
					user.id !== NULLABLE_USER.id
						? await checkIfUsersAreFriends(user.id, targetUser.id ?? '')
						: false;
				if (areFriends) {
					friendStatus = 'are-friends';
				}
			}

			const userStatistics = await getUserStatistics(targetUser.id ?? '');

			return createSuccessResponse(
				handlerType,
				`Successfully fetched user profile details for ${targetUsername}`,
				{
					targetUser: visibleTargetUser,
					friendStatus: (user.id !== NULLABLE_USER.id
						? friendStatus
						: 'irrelevant') as TFriendStatus,
					userStatistics,
					linkedAccounts,
				},
			);
		} catch (error) {
			logger.error(error);

			return createErrorResponse(
				handlerType,
				HttpStatus.InternalServerError,
				'An unexpected error occured while trying to fetch the user profile details',
			);
		}
	});
}
