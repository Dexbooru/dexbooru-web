import type { Prisma, UserModerationStatus, UserRole } from '#generated/prisma/client.ts';
import { roundNumber } from '#lib/client/helpers/posts.ts';
import { MODERATOR_USER_SELECTORS, USER_SELF_SELECTORS } from '#lib/server/constants/users.ts';
import type { TPostOrderByColumn } from '#lib/shared/types/posts.ts';
import prisma from '../prisma';

type TUserSelect = Prisma.UserSelect;
type TPostSelect = Prisma.PostSelect;

export async function findAllModerators() {
	return await prisma.user.findMany({
		where: {
			role: {
				in: ['MODERATOR', 'OWNER'],
			},
		},
		select: MODERATOR_USER_SELECTORS,
	});
}

export async function updateUserRoleById(id: string, newRole: UserRole) {
	const superRolePromotionAt = ['OWNER', 'MODERATOR'].includes(newRole) ? new Date() : null;

	const updatedUser = await prisma.user.update({
		where: {
			id,
		},
		data: {
			role: newRole,
			superRolePromotionAt,
		},
	});

	return updatedUser;
}

export async function updateUserRoleByUsername(username: string, newRole: UserRole) {
	const superRolePromotionAt = ['OWNER', 'MODERATOR'].includes(newRole) ? new Date() : null;

	const updatedUser = await prisma.user.update({
		where: {
			username,
		},
		data: {
			role: newRole,
			superRolePromotionAt,
		},
	});

	return updatedUser;
}

export async function getUserStatistics(userId: string) {
	const totalPostsPromise = prisma.post.count({
		where: { authorId: userId },
	});

	const totalCommentsPromise = prisma.comment.count({
		where: { authorId: userId },
	});

	const postAggregatesPromise = prisma.post.aggregate({
		where: { authorId: userId },
		_sum: {
			likes: true,
			views: true,
		},
		_avg: {
			likes: true,
			views: true,
		},
	});

	const [totalPosts, totalComments, postAggregates] = await Promise.all([
		totalPostsPromise,
		totalCommentsPromise,
		postAggregatesPromise,
	]);

	return {
		totalPosts,
		totalComments,
		totalLikes: roundNumber(postAggregates._sum.likes ?? 0, 2),
		averageLikes: roundNumber(postAggregates._avg.likes ?? 0, 2),
		totalViews: roundNumber(postAggregates._sum.views ?? 0, 2),
		averageViews: roundNumber(postAggregates._avg.views ?? 0, 2),
	};
}

export async function checkIfUsersAreFriends(
	senderUserId: string,
	receiverUserId: string,
): Promise<boolean> {
	const friendResult = await prisma.user.findUnique({
		where: {
			id: senderUserId,
			friends: {
				some: {
					id: receiverUserId,
				},
			},
		},
		select: {
			id: true,
		},
	});

	return !!friendResult;
}

export async function createFriend(senderUserId: string, receiverUserId: string): Promise<boolean> {
	const modifiedSenderUserRecord = await prisma.user.update({
		where: {
			id: senderUserId,
		},
		data: {
			friends: {
				connect: {
					id: receiverUserId,
				},
			},
		},
	});

	const modifiedReceiverUserRecord = await prisma.user.update({
		where: {
			id: receiverUserId,
		},
		data: {
			friends: {
				connect: {
					id: senderUserId,
				},
			},
		},
	});

	return !!modifiedSenderUserRecord && !!modifiedReceiverUserRecord;
}

export async function deleteFriend(senderUserId: string, receiverUserId: string): Promise<boolean> {
	const modifiedSenderUserRecord = await prisma.user.update({
		where: {
			id: senderUserId,
		},
		data: {
			friends: {
				disconnect: {
					id: receiverUserId,
				},
			},
		},
	});

	const modifiedReceiverUserRecord = await prisma.user.update({
		where: {
			id: receiverUserId,
		},
		data: {
			friends: {
				disconnect: {
					id: senderUserId,
				},
			},
		},
	});

	return !!modifiedReceiverUserRecord && !!modifiedSenderUserRecord;
}

export async function findLikedPostsFromSubset<S extends TPostSelect>(
	userId: string,
	posts: { id: string }[],
	selectors: S,
) {
	const postIds = posts.map((post) => post.id);
	const likedPostsInSubsetData = await prisma.user.findUnique({
		where: {
			id: userId,
		},
		select: {
			likedPosts: {
				where: {
					id: {
						in: postIds,
					},
				},
				select: selectors,
			},
		},
	});

	return likedPostsInSubsetData ? likedPostsInSubsetData.likedPosts : [];
}

export async function findLikedPostsByAuthorId<S extends TPostSelect>(
	pageNumber: number,
	pageLimit: number,
	authorId: string,
	orderBy: TPostOrderByColumn,
	ascending: boolean,
	selectors: S,
) {
	const data = await prisma.user.findFirst({
		where: {
			id: authorId,
		},
		select: {
			likedPosts: {
				select: selectors,
				orderBy: {
					[orderBy]: ascending ? 'asc' : 'desc',
				},
				skip: pageNumber * pageLimit,
				take: pageLimit,
			},
		},
	});

	if (!data) return [];

	return data.likedPosts;
}

export async function findUserById<S extends TUserSelect>(id: string, selectors: S) {
	return await prisma.user.findUnique({
		where: {
			id,
		},
		select: selectors,
	});
}

export async function findUserByEmail<S extends TUserSelect>(email: string, selectors: S) {
	return await prisma.user.findFirst({
		where: {
			email,
		},
		select: selectors,
	});
}

export async function findUserByName<S extends TUserSelect>(username: string, selectors: S) {
	return await prisma.user.findFirst({
		where: {
			username,
		},
		select: selectors,
	});
}

export async function findUserByNameOrEmail(email: string, username: string) {
	return await prisma.user.findFirst({
		where: {
			OR: [{ email }, { username }],
		},
	});
}

export async function updatePasswordByUserId(
	userId: string,
	newPassword: string,
): Promise<boolean> {
	const updateUserPasswordBatchResult = await prisma.user.updateMany({
		where: {
			id: userId,
		},
		data: {
			password: newPassword,
			updatedAt: new Date(),
		},
	});

	return updateUserPasswordBatchResult.count > 0;
}

export async function updateUsernameByUserId(
	userId: string,
	newUsername: string,
): Promise<boolean> {
	const updateUsernameBatchResult = await prisma.user.updateMany({
		where: {
			id: userId,
		},
		data: {
			username: newUsername,
			updatedAt: new Date(),
		},
	});

	return updateUsernameBatchResult.count > 0;
}

export async function updateProfilePictureByUserId(
	userId: string,
	newProfilePictureUrl: string,
): Promise<boolean> {
	const updatedProfilePictureBatchResult = await prisma.user.updateMany({
		where: {
			id: userId,
		},
		data: {
			profilePictureUrl: newProfilePictureUrl,
			updatedAt: new Date(),
		},
	});

	return updatedProfilePictureBatchResult.count > 0;
}

export async function deleteUserById(userId: string): Promise<boolean> {
	if (!userId) return false;

	const deleteUserBatchResult = await prisma.user.deleteMany({
		where: {
			id: userId,
		},
	});

	return deleteUserBatchResult.count > 0;
}

export async function updateUserModerationStatus(userId: string, status: UserModerationStatus) {
	return await prisma.user.update({
		where: {
			id: userId,
		},
		data: {
			moderationStatus: status,
			updatedAt: new Date(),
		},
	});
}

export async function createUser(
	username: string,
	email: string,
	password: string,
	profilePictureUrl: string,
	emailVerified = false,
) {
	return await prisma.user.create({
		data: {
			email,
			username,
			password,
			profilePictureUrl,
			emailVerified,
		},
	});
}

export async function updateEmailVerifiedByUserId(userId: string, verified: boolean) {
	return prisma.user.update({
		where: { id: userId },
		data: { emailVerified: verified, updatedAt: new Date() },
	});
}

export async function findUserSelf(userId: string) {
	return await prisma.user.findUnique({
		select: USER_SELF_SELECTORS,
		where: {
			id: userId,
		},
	});
}
