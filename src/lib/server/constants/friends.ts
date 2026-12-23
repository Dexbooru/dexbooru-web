import type { Prisma } from '#generated/prisma/client.ts';
import type { TFriendRequestAction } from '#lib/shared/types/friends.ts';

export const PUBLIC_FRIEND_REQUEST_SELECTORS = {
	sentAt: true,
	senderUser: {
		select: {
			username: true,
			id: true,
			profilePictureUrl: true,
		},
	},
} as const satisfies Prisma.FriendRequestSelect;

export const FRIEND_REQUEST_LIST_SELECTORS = {
	sentAt: true,
	senderUser: {
		select: {
			id: true,
			username: true,
			profilePictureUrl: true,
		},
	},
	receiverUser: {
		select: {
			id: true,
			username: true,
			profilePictureUrl: true,
		},
	},
} as const satisfies Prisma.FriendRequestSelect;

export const SENT_FRIEND_REQUEST_SELECTORS = {
	sentAt: true,
	receiverUser: {
		select: {
			id: true,
			username: true,
			profilePictureUrl: true,
		},
	},
} as const satisfies Prisma.FriendRequestSelect;

export const CHAT_FRIEND_SELECTORS = {
	id: true,
	username: true,
	profilePictureUrl: true,
} as const satisfies Prisma.UserSelect;

export const FRIEND_REQUEST_ACTIONS: TFriendRequestAction[] = ['accept', 'decline'] as const;

export type PublicFriendRequestPayload = Prisma.FriendRequestGetPayload<{
	select: typeof PUBLIC_FRIEND_REQUEST_SELECTORS;
}>;
export type FriendRequestListPayload = Prisma.FriendRequestGetPayload<{
	select: typeof FRIEND_REQUEST_LIST_SELECTORS;
}>;
export type SentFriendRequestPayload = Prisma.FriendRequestGetPayload<{
	select: typeof SENT_FRIEND_REQUEST_SELECTORS;
}>;
export type ChatFriendPayload = Prisma.UserGetPayload<{ select: typeof CHAT_FRIEND_SELECTORS }>;
