import type { Prisma } from '#generated/prisma/browser.ts';

export const PUBLIC_COMMENT_SELECT = {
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

export const GENERAL_COMMENTS_SELECT = {
	id: true,
	content: true,
	postId: true,
	createdAt: true,
	updatedAt: true,
	parentComment: {
		select: {
			id: true,
			createdAt: true,
			updatedAt: true,
			content: true,
			author: {
				select: {
					username: true,
					profilePictureUrl: true,
				},
			},
		},
	},
	author: {
		select: {
			username: true,
			profilePictureUrl: true,
		},
	},
} as const satisfies Prisma.CommentSelect;

export const AUTHOR_COMMENT_SELECT = {
	id: true,
	postId: true,
	authorId: true,
	content: true,
	createdAt: true,
	parentComment: {
		select: {
			content: true,
			createdAt: true,
			author: {
				select: {
					id: true,
					username: true,
					profilePictureUrl: true,
				},
			},
		},
	},
} as const satisfies Prisma.CommentSelect;

export type TCommentCreateBody = {
	parentCommentId: string | null;
	content: string;
};

export type TCommentDeleteBody = {
	commentId: string;
};

export type TCommentEditBody = {
	commentId: string;
	updatedContent: string;
};

export type TComment = Prisma.CommentGetPayload<{ select: typeof PUBLIC_COMMENT_SELECT }> & {
	parentComment?: Prisma.CommentGetPayload<{ select: typeof PUBLIC_COMMENT_SELECT }>;
	updatedAt: Date;
	parentCommentId: string | null;
	replyCount: number;
};

export type TGeneralComment = Prisma.CommentGetPayload<{ select: typeof GENERAL_COMMENTS_SELECT }>;
export type TAuthorComment = Prisma.CommentGetPayload<{ select: typeof AUTHOR_COMMENT_SELECT }>;

export type TCommentOrderByColumn = 'createdAt' | 'updatedAt';

export type TCommentPaginationData<TCommentItem = TGeneralComment> = {
	pageNumber: number;
	ascending: boolean;
	orderBy: TCommentOrderByColumn;
	comments: TCommentItem[];
};
