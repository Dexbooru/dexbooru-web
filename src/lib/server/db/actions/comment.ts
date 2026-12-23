import type { Prisma } from '#generated/prisma/client.ts';
import { getApplicationConfiguration } from '#lib/server/applicationConfiguration/index.ts';
import { PUBLIC_COMMENT_SELECTORS } from '#lib/server/constants/comments.ts';
import type { TCommentOrderByColumn } from '#lib/shared/types/comments.ts';
import { indexPayloadsById } from '../payloadId';
import prisma from '../prisma';

type TCommentSelect = Prisma.CommentSelect;

export async function findComments<S extends TCommentSelect>(
	pageNumber: number,
	orderBy: TCommentOrderByColumn,
	ascending: boolean,
	selectors: S,
) {
	const { maximumCommentsPerPage } = await getApplicationConfiguration();
	return await prisma.comment.findMany({
		select: selectors,
		skip: pageNumber * maximumCommentsPerPage,
		take: maximumCommentsPerPage,
		orderBy: {
			[orderBy]: ascending ? 'asc' : 'desc',
		},
	});
}

export async function findCommentById<S extends TCommentSelect>(commentId: string, selectors: S) {
	return await prisma.comment.findFirst({
		relationLoadStrategy: 'join',
		where: {
			id: commentId,
		},
		select: selectors,
	});
}

export async function findCommentsByIds<S extends TCommentSelect>(
	commentIds: string[],
	selectors: S,
) {
	if (commentIds.length === 0) {
		return [];
	}

	return await prisma.comment.findMany({
		where: {
			id: { in: commentIds },
		},
		select: selectors,
	});
}

export async function findCommentAncestorChain<S extends TCommentSelect & { id: true }>(
	commentId: string,
	selectors: S,
) {
	const lineage: string[] = [];
	const visited = new Set<string>();
	let currentCommentId: string | null = commentId;

	while (currentCommentId) {
		if (visited.has(currentCommentId)) break;
		visited.add(currentCommentId);

		const ancestor: { id: string; parentCommentId: string | null } | null =
			await prisma.comment.findFirst({
				where: {
					id: currentCommentId,
				},
				select: {
					id: true,
					parentCommentId: true,
				},
			});
		if (!ancestor) break;

		lineage.push(ancestor.id);
		currentCommentId = ancestor.parentCommentId;
	}

	if (lineage.length === 0) return [];

	const reversedLineage = [...lineage].reverse();
	const comments = await prisma.comment.findMany({
		where: {
			id: {
				in: reversedLineage,
			},
		},
		select: {
			...selectors,
			id: true as const,
		},
	});
	const commentsById = indexPayloadsById(comments);
	return reversedLineage
		.map((lineageCommentId) => commentsById.get(lineageCommentId))
		.filter((comment) => comment !== undefined);
}

export async function editCommentContentById(commentId: string, updatedContent: string) {
	return await prisma.comment.update({
		where: {
			id: commentId,
		},
		data: {
			content: updatedContent,
			updatedAt: new Date(),
		},
		select: {
			id: true,
			content: true,
			updatedAt: true,
		},
	});
}

export async function deleteCommentById(commentId: string, postId: string): Promise<boolean> {
	const deletedComment = await prisma.comment.delete({
		where: {
			id: commentId,
		},
	});

	if (deletedComment.parentCommentId) {
		prisma.comment.update({
			where: {
				id: deletedComment.parentCommentId,
			},
			data: {
				replyCount: {
					decrement: 1,
				},
			},
		});
	}

	prisma.post.update({
		where: {
			id: postId,
		},
		data: {
			commentCount: {
				decrement: 1,
			},
		},
	});

	return !!deletedComment;
}

export async function findCommentsByAuthorId<S extends TCommentSelect>(
	authorId: string,
	pageNumber: number,
	pageLimit: number,
	orderBy: TCommentOrderByColumn,
	selectors: S,
) {
	return await prisma.comment.findMany({
		where: {
			authorId,
		},
		select: selectors,
		skip: pageNumber * pageLimit,
		take: pageLimit,
		orderBy: {
			[orderBy]: 'desc',
		},
	});
}

export async function findCommentsByPostId<S extends TCommentSelect>(postId: string, selectors: S) {
	return await prisma.comment.findMany({
		where: {
			postId,
		},
		select: selectors,
		orderBy: {
			createdAt: 'desc',
		},
	});
}

export async function findPaginatedCommentsByPostId<S extends TCommentSelect>(
	postId: string,
	parentCommentId: string | null,
	pageNumber: number,
	pageLimit: number,
	selectors: S,
) {
	return await prisma.comment.findMany({
		where: {
			postId,
			parentCommentId,
		},
		select: selectors,
		skip: pageNumber * pageLimit,
		take: pageLimit,
		orderBy: {
			createdAt: 'desc',
		},
	});
}

export async function updateParentCommentReplyCount(parentCommentId: string) {
	await prisma.comment.update({
		where: {
			id: parentCommentId,
		},
		data: {
			replyCount: {
				increment: 1,
			},
		},
	});
}

export async function updatePostCommentCount(postId: string) {
	await prisma.post.update({
		where: {
			id: postId,
		},
		data: {
			commentCount: {
				increment: 1,
			},
		},
	});
}

export async function createComment(
	authorId: string,
	postId: string,
	content: string,
	parentCommentId: string | null,
) {
	const newComment = await prisma.comment.create({
		data: {
			authorId,
			postId,
			content,
			parentCommentId,
		},
		select: PUBLIC_COMMENT_SELECTORS,
	});

	if (parentCommentId) {
		await updateParentCommentReplyCount(parentCommentId);
	}

	await updatePostCommentCount(postId);

	return newComment;
}
