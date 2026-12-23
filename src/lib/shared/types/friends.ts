import type { Prisma } from '#generated/prisma/browser.ts';

const CHAT_FRIEND_SELECT = {
	id: true,
	username: true,
	profilePictureUrl: true,
} as const satisfies Prisma.UserSelect;

export const FRIEND_REQUEST_LIST_SELECT = {
	sentAt: true,
	senderUser: {
		select: CHAT_FRIEND_SELECT,
	},
	receiverUser: {
		select: CHAT_FRIEND_SELECT,
	},
} as const satisfies Prisma.FriendRequestSelect;

export const SENT_FRIEND_REQUEST_SELECT = {
	sentAt: true,
	receiverUser: {
		select: CHAT_FRIEND_SELECT,
	},
} as const satisfies Prisma.FriendRequestSelect;

export type TChatFriend = Prisma.UserGetPayload<{ select: typeof CHAT_FRIEND_SELECT }>;

export type TFriendRequest = Prisma.FriendRequestGetPayload<{
	select: typeof FRIEND_REQUEST_LIST_SELECT;
}>;

export type TSentFriendRequest = Prisma.FriendRequestGetPayload<{
	select: typeof SENT_FRIEND_REQUEST_SELECT;
}>;

export type TFriendData = {
	friends: TChatFriend[];
	sentFriendRequests: (TChatFriend & { sentAt: Date })[];
	receivedFriendRequests: (TChatFriend & { sentAt: Date })[];
};

export type TFriendRequestSelector = Prisma.FriendRequestSelect;

export type TFriendRequestAction = 'accept' | 'decline';
export type TFriendStatus =
	'not-friends' | 'request-pending' | 'are-friends' | 'is-self' | 'irrelevant';

export type TFriendRequestSendBody = {
	receiverUsername: string;
};

export type TFriendRequestHandleBody = {
	action: TFriendRequestAction;
};

export type TFriendRemoveBody = {
	receiverUserId: string;
};
