import type { Prisma } from '#generated/prisma/browser.ts';
import type { getUserStatistics } from '#lib/server/db/actions/user.ts';

const PUBLIC_USER_SELECT = {
	id: true,
	username: true,
	createdAt: true,
	email: true,
	emailVerified: true,
	profilePictureUrl: true,
	role: true,
	moderationStatus: true,
} as const satisfies Prisma.UserSelect;

export const USER_PROFILE_SELECT = {
	...PUBLIC_USER_SELECT,
	updatedAt: true,
	linkedAccounts: {
		select: {
			id: true,
			platform: true,
			platformUsername: true,
			isPublic: true,
		},
	},
} as const satisfies Prisma.UserSelect;

export const MODERATOR_USER_SELECT = {
	id: true,
	username: true,
	profilePictureUrl: true,
	role: true,
	superRolePromotionAt: true,
} as const satisfies Prisma.UserSelect;

export type TUser = Prisma.UserGetPayload<{ select: typeof PUBLIC_USER_SELECT }>;
export type TUserProfile = Prisma.UserGetPayload<{ select: typeof USER_PROFILE_SELECT }>;
export type TVisibleUserProfile = Omit<TUserProfile, 'email' | 'updatedAt'> &
	Partial<Pick<TUserProfile, 'email' | 'updatedAt'>>;
export type TModeratorUser = Prisma.UserGetPayload<{ select: typeof MODERATOR_USER_SELECT }>;
export type TUserStatistics = Awaited<ReturnType<typeof getUserStatistics>>;
