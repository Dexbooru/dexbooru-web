import type { Prisma } from '#generated/prisma/client.ts';

export const AUTH_USER_SELECTORS = {
	id: true,
	username: true,
	createdAt: true,
	email: true,
	emailVerified: true,
	profilePictureUrl: true,
	role: true,
	moderationStatus: true,
	password: true,
} as const satisfies Prisma.UserSelect;

export const PUBLIC_USER_SELECTORS = {
	id: true,
	username: true,
	createdAt: true,
	email: true,
	emailVerified: true,
	profilePictureUrl: true,
	role: true,
	moderationStatus: true,
} as const satisfies Prisma.UserSelect;

export const JWT_USER_SELECTORS = {
	id: true,
} as const satisfies Prisma.UserSelect;

export const MODERATOR_USER_SELECTORS = {
	id: true,
	username: true,
	profilePictureUrl: true,
	role: true,
	superRolePromotionAt: true,
} as const satisfies Prisma.UserSelect;

export const USER_SELF_SELECTORS = {
	id: true,
	profilePictureUrl: true,
	username: true,
	email: true,
	role: true,
	createdAt: true,
	updatedAt: true,
	preferences: {
		select: {
			autoBlurNsfw: true,
			twoFactorAuthenticationEnabled: true,
			hidePostMetadataOnPreview: true,
			hideCollectionMetadataOnPreview: true,
			hideImageCarousel: false,
			customSideWideCss: true,
			blacklistedArtists: true,
			blacklistedTags: true,
		},
	},
} as const satisfies Prisma.UserSelect;

export const USER_PROFILE_SELECTORS = {
	...PUBLIC_USER_SELECTORS,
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

export type PublicUserPayload = Prisma.UserGetPayload<{ select: typeof PUBLIC_USER_SELECTORS }>;
export type JwtUserPayload = Prisma.UserGetPayload<{ select: typeof JWT_USER_SELECTORS }>;
export type ModeratorUserPayload = Prisma.UserGetPayload<{
	select: typeof MODERATOR_USER_SELECTORS;
}>;
export type UserSelfPayload = Prisma.UserGetPayload<{ select: typeof USER_SELF_SELECTORS }>;
export type UserProfilePayload = Prisma.UserGetPayload<{ select: typeof USER_PROFILE_SELECTORS }>;
