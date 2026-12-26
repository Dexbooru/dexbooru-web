import type { Prisma, PostModerationStatus, PostSourceType } from '#generated/prisma/browser.ts';
import type { TComment } from './comments';
import type { TPostSourceType } from './sauceNao';

export type TPostLikeAction = 'like' | 'dislike';

export type TLikePutBody = {
	action: TPostLikeAction;
};

export type TPostSource = {
	id: string;
	postId: string;
	sourceTitle: string;
	sourceType: PostSourceType;
	characterName: string;
};

export type TPostSourceInput = Omit<TPostSource, 'id'>;

export type TUpdatePostBody = {
	description: string;
	sourceLink: string;
	deletionPostImageUrls: string[];
	newPostImagesContent: string[];
};

export type TPostLabel = {
	id?: string;
	name: string;
	postCount?: number;
};

export type THydratedPostLabels = {
	tags: TPostLabel[];
	artists: TPostLabel[];
};

const PUBLIC_POST_SELECT = {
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

export const PAGE_SERVER_LOAD_POST_SELECT = {
	...PUBLIC_POST_SELECT,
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

const PUBLIC_COMMENT_SELECT = {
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
} as const satisfies Prisma.CommentSelect;

const PUBLIC_POST_SOURCE_SELECT = {
	id: true,
	characterName: true,
	sourceTitle: true,
	sourceType: true,
} as const satisfies Prisma.PostSourceSelect;

export const POST_DETAIL_SELECT = {
	...PUBLIC_POST_SELECT,
	comments: {
		select: PUBLIC_COMMENT_SELECT,
	},
	sources: {
		select: PUBLIC_POST_SOURCE_SELECT,
	},
} as const satisfies Prisma.PostSelect;

export const SIMILARITY_RESULT_SELECT = {
	id: true,
	createdAt: true,
	tagString: true,
	artistString: true,
	imageUrls: true,
	isNsfw: true,
	sources: {
		select: PUBLIC_POST_SOURCE_SELECT,
	},
} as const satisfies Prisma.PostSelect;

export type TPublicPostPayload = Prisma.PostGetPayload<{ select: typeof PUBLIC_POST_SELECT }>;
export type TPageLoadPostPayload = Prisma.PostGetPayload<{
	select: typeof PAGE_SERVER_LOAD_POST_SELECT;
}>;
export type TPostDetailPayload = Prisma.PostGetPayload<{ select: typeof POST_DETAIL_SELECT }>;
export type TSimilarityPostPayload = Prisma.PostGetPayload<{
	select: typeof SIMILARITY_RESULT_SELECT;
}>;

export type TPost = TPublicPostPayload & THydratedPostLabels;
export type TPageLoadPost = TPageLoadPostPayload & THydratedPostLabels;
export type TPostDetail = TPostDetailPayload & THydratedPostLabels;
export type TSimilarityPost = TSimilarityPostPayload & THydratedPostLabels;

export type TPostDetailPageData = {
	post: TPostDetail;
	similarPosts: TSimilarityPost[];
	similarities: Record<string, number>;
	uploadedSuccessfully: boolean;
	hasLikedPost: boolean;
};

export type TPostCard = Pick<
	TPageLoadPost,
	'id' | 'imageUrls' | 'videoUrls' | 'isNsfw' | 'moderationStatus' | 'tags' | 'artists'
>;

export type THiddenPagePostData = {
	nsfwPosts: TPageLoadPost[];
	blacklistedPosts: TPageLoadPost[];
};

export type TPostPaginationData<TPostItem extends { id: string } = TPageLoadPost> = {
	posts: TPostItem[];
	pageNumber: number;
	ascending: boolean;
	orderBy: TPostOrderByColumn;
};

export type TPostDuplicate = Pick<TPost, 'id' | 'imageUrls' | 'description'>;

export type TPostSourceSelector = Prisma.PostSourceSelect;
export type TPostSelector = Prisma.PostSelect;
export type TPostOrderByColumn = 'likes' | 'createdAt' | 'views' | 'commentCount' | 'updatedAt';

export type {
	PostImageSimilarityMlResult,
	PostImageSimilarityResult,
	PostImageSimilaritySearchResponse,
} from './postImageSimilarity';

export type TPostDraft = {
	isNsfw: boolean;
	tags: string[];
	artists: string[];
	description: string;
	sourceLink: string;
	characterName: string;
	sourceTitle: string;
	sourceType: TPostSourceType | '';
};

export type { PostModerationStatus };
export type { TComment };
