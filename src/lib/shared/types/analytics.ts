import type { Prisma } from '#generated/prisma/browser.ts';

export const ANALYTICS_TOP_VIEWED_POST_SELECT = {
	id: true,
	createdAt: true,
	description: true,
	views: true,
	author: {
		select: {
			username: true,
			profilePictureUrl: true,
		},
	},
} as const satisfies Prisma.PostSelect;

export const ANALYTICS_TOP_LIKED_POST_SELECT = {
	id: true,
	createdAt: true,
	description: true,
	likes: true,
	author: {
		select: {
			username: true,
			profilePictureUrl: true,
		},
	},
} as const satisfies Prisma.PostSelect;

export const ANALYTICS_LABEL_SELECT = {
	name: true,
	postCount: true,
} as const satisfies Prisma.TagSelect;

type TAnalyticsData = {
	topTags: Prisma.TagGetPayload<{ select: typeof ANALYTICS_LABEL_SELECT }>[];
	topArtists: Prisma.ArtistGetPayload<{ select: typeof ANALYTICS_LABEL_SELECT }>[];
	topLikedPosts: Prisma.PostGetPayload<{ select: typeof ANALYTICS_TOP_LIKED_POST_SELECT }>[];
	topViewedPosts: Prisma.PostGetPayload<{ select: typeof ANALYTICS_TOP_VIEWED_POST_SELECT }>[];
};

export type { TAnalyticsData };
