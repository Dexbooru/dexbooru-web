import type { Prisma } from '#generated/prisma/client.ts';
import type { TPostLikeAction, TPostOrderByColumn } from '#lib/shared/types/posts.ts';

export const VALID_ORDERBY_COLUMNS: TPostOrderByColumn[] = ['createdAt', 'likes', 'views'];

export const POST_LIKE_ACTIONS: TPostLikeAction[] = ['like', 'dislike'];

export const PUBLIC_POST_SOURCE_SELECTORS = {
	id: true,
	characterName: true,
	sourceTitle: true,
	sourceType: true,
} as const satisfies Prisma.PostSourceSelect;

export const PUBLIC_POST_SELECTORS = {
	id: true,
	sourceLink: true,
	description: true,
	isNsfw: true,
	createdAt: true,
	updatedAt: true,
	moderationStatus: true,
	imageUrls: true,
	imageHeights: true,
	imageWidths: true,
	videoUrls: true,
	likes: true,
	views: true,
	commentCount: true,
	author: {
		select: {
			id: true,
			username: true,
			profilePictureUrl: true,
		},
	},
	artistString: true,
	tagString: true,
	tags: false,
	artists: false,
} as const satisfies Prisma.PostSelect;

export const PAGE_SERVER_LOAD_POST_SELECTORS = {
	...PUBLIC_POST_SELECTORS,
	sourceLink: false,
	description: false,
	moderationStatus: true,
	likes: false,
	views: false,
	commentCount: false,
	createdAt: false,
	updatedAt: false,
	author: false,
	authorId: false,
	imageHeights: false,
	imageWidths: false,
	tagString: true,
	artistString: true,
	tags: false,
	artists: false,
} as const satisfies Prisma.PostSelect;

export const POST_DETAIL_SELECTORS = {
	...PUBLIC_POST_SELECTORS,
	comments: {
		select: {
			id: true,
			postId: true,
			parentCommentId: true,
			replyCount: true,
			content: true,
			createdAt: true,
			updatedAt: true,
			author: {
				select: {
					id: true,
					username: true,
					profilePictureUrl: true,
				},
			},
		},
	},
	sources: {
		select: PUBLIC_POST_SOURCE_SELECTORS,
	},
} as const satisfies Prisma.PostSelect;

export const SIMILARITY_CANDIDATE_SELECTORS = {
	id: true,
	tagString: true,
	artistString: true,
	createdAt: true,
	sources: {
		select: {
			sourceTitle: true,
			sourceType: true,
			characterName: true,
		},
	},
} as const satisfies Prisma.PostSelect;

export const SIMILARITY_RESULT_SELECTORS = {
	id: true,
	createdAt: true,
	tagString: true,
	artistString: true,
	imageUrls: true,
	isNsfw: true,
	sources: {
		select: PUBLIC_POST_SOURCE_SELECTORS,
	},
} as const satisfies Prisma.PostSelect;

export const DELETE_POST_SELECTORS = {
	tags: {
		select: {
			name: true,
		},
	},
	artists: {
		select: {
			name: true,
		},
	},
} as const satisfies Prisma.PostSelect;

export const ANALYTICS_TOP_VIEWED_POST_SELECTORS = {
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

export const ANALYTICS_TOP_LIKED_POST_SELECTORS = {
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

export type PublicPostSourcePayload = Prisma.PostSourceGetPayload<{
	select: typeof PUBLIC_POST_SOURCE_SELECTORS;
}>;
export type PublicPostPayload = Prisma.PostGetPayload<{ select: typeof PUBLIC_POST_SELECTORS }>;
export type PageLoadPostPayload = Prisma.PostGetPayload<{
	select: typeof PAGE_SERVER_LOAD_POST_SELECTORS;
}>;
export type PostDetailPayload = Prisma.PostGetPayload<{ select: typeof POST_DETAIL_SELECTORS }>;
export type SimilarityCandidatePayload = Prisma.PostGetPayload<{
	select: typeof SIMILARITY_CANDIDATE_SELECTORS;
}>;
export type SimilarityResultPayload = Prisma.PostGetPayload<{
	select: typeof SIMILARITY_RESULT_SELECTORS;
}>;
export type DeletedPostPayload = Prisma.PostGetPayload<{ select: typeof DELETE_POST_SELECTORS }>;
export type AnalyticsTopViewedPostPayload = Prisma.PostGetPayload<{
	select: typeof ANALYTICS_TOP_VIEWED_POST_SELECTORS;
}>;
export type AnalyticsTopLikedPostPayload = Prisma.PostGetPayload<{
	select: typeof ANALYTICS_TOP_LIKED_POST_SELECTORS;
}>;

export const MAXIMUM_DUPLICATES_TO_SEARCH_ON_POST_UPLOAD = 2;
