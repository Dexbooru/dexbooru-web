import type { LinkedUserAccount } from '#generated/prisma/client.ts';
import { handleGetUser } from '#lib/server/controllers/users/index.ts';
import type { TFriendStatus } from '#lib/shared/types/friends.ts';
import type { TUser, TUserStatistics } from '#lib/shared/types/users.ts';
import type { PageServerLoad } from './$types';

type UserResponse = {
	targetUser: TUser;
	friendStatus: TFriendStatus;
	userStatistics: TUserStatistics;
	linkedAccounts: LinkedUserAccount[];
};

export const load: PageServerLoad = async (event) => {
	return (await handleGetUser(event, 'page-server-load')) as UserResponse;
};
