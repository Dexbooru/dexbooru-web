import type { FriendRequest, Prisma } from '#generated/prisma/client.ts';

import {
	CHAT_FRIEND_SELECTORS,
	FRIEND_REQUEST_LIST_SELECTORS,
	SENT_FRIEND_REQUEST_SELECTORS,
} from '#lib/server/constants/friends.ts';
import prisma from '../prisma';

type TFriendRequestSelect = Prisma.FriendRequestSelect;

export async function findAllUserFriendRequests(userId: string) {
	const friendRequests = await prisma.friendRequest.findMany({
		where: {
			OR: [
				{
					senderUserId: userId,
				},
				{
					receiverUserId: userId,
				},
			],
		},
		select: FRIEND_REQUEST_LIST_SELECTORS,
	});

	const sentFriendRequests = friendRequests
		.filter((friendRequest) => friendRequest.senderUser.id === userId)
		.map((friendRequest) => ({ ...friendRequest.receiverUser, sentAt: friendRequest.sentAt }));
	const receivedFriendRequests = friendRequests
		.filter((friendRequest) => friendRequest.receiverUser.id === userId)
		.map((friendRequest) => ({ ...friendRequest.senderUser, sentAt: friendRequest.sentAt }));

	return {
		sentFriendRequests,
		receivedFriendRequests,
	};
}

export async function findFriendRequestsSent(senderUserId: string) {
	return await prisma.friendRequest.findMany({
		where: {
			senderUserId,
		},
		orderBy: {
			sentAt: 'desc',
		},
		select: SENT_FRIEND_REQUEST_SELECTORS,
	});
}

export async function findFriendRequests<S extends TFriendRequestSelect>(
	receiverUserId: string,
	selectors: S,
) {
	return await prisma.friendRequest.findMany({
		where: {
			receiverUserId,
		},
		select: selectors,
		orderBy: {
			sentAt: 'desc',
		},
	});
}

export async function createFriendRequest(
	senderUserId: string,
	receiverUserId: string,
): Promise<FriendRequest> {
	const newFriendRequest = await prisma.friendRequest.create({
		data: {
			senderUserId,
			receiverUserId,
		},
	});

	return newFriendRequest;
}

export async function deleteFriendRequest(
	senderUserId: string,
	receiverUserId: string,
): Promise<boolean> {
	const deleteFriendRequestBatchResult = await prisma.friendRequest.deleteMany({
		where: {
			OR: [
				{
					senderUserId,
					receiverUserId,
				},
				{
					senderUserId: receiverUserId,
					receiverUserId: senderUserId,
				},
			],
		},
	});

	return deleteFriendRequestBatchResult.count > 0;
}

export async function checkIfUserIsFriended(
	senderUserId: string,
	receiverUserId: string,
): Promise<boolean> {
	const friendRequest = await prisma.friendRequest.findFirst({
		where: {
			senderUserId,
			receiverUserId,
		},
	});

	return !!friendRequest;
}

export async function findFriendsForUser(userId: string) {
	const data = await prisma.user.findFirst({
		where: {
			id: userId,
		},
		select: {
			friends: {
				select: CHAT_FRIEND_SELECTORS,
			},
		},
	});

	return data?.friends ?? [];
}
