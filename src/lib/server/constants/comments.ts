import type { Prisma } from '#generated/prisma/client.ts';

export const GENERAL_COMMENTS_SELECTORS = {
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

export const PUBLIC_COMMENT_SELECTORS = {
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

export const PUBLIC_AUTHOR_COMMENT_SELECTIONS = {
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

export type GeneralCommentPayload = Prisma.CommentGetPayload<{
	select: typeof GENERAL_COMMENTS_SELECTORS;
}>;
export type PublicCommentPayload = Prisma.CommentGetPayload<{
	select: typeof PUBLIC_COMMENT_SELECTORS;
}>;
export type AuthorCommentPayload = Prisma.CommentGetPayload<{
	select: typeof PUBLIC_AUTHOR_COMMENT_SELECTIONS;
}>;
