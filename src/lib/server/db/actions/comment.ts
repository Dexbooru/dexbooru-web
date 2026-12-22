import type { Comment } from '#generated/prisma/client.ts';
import { getApplicationConfiguration } from '#lib/server/applicationConfiguration/index.ts';
import type { TCommentSelector } from '#lib/server/types/comments.ts';
import type { TCommentOrderByColumn } from '#lib/shared/types/comments.ts';
import prisma from '../prisma';

export async function findComments(
	pageNumber: number,
	orderBy: TCommentOrderByColumn,
	ascending: boolean,
	selectors?: TCommentSelector,
) {
	const { maximumCommentsPerPage } = await getApplicationConfiguration();
	const comments = await prisma.comment.findMany({
		select: selectors,
		skip: pageNumber * maximumCommentsPerPage,
		take: maximumCommentsPerPage,
		orderBy: {
			[orderBy]: ascending ? 'asc' : 'desc',
		},
	});

	return comments;
}

export async function findCommentById(commentId: string, selectors?: TCommentSelector) {
	return await prisma.comment.findFirst({
		relationLoadStrategy: 'join',
		where: {
			id: commentId,
		},
		select: selectors,
	});
}

export async function findCommentsByIds(commentIds: string[], selectors?: TCommentSelector) {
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

export async function findCommentAncestorChain(commentId: string, selectors?: TCommentSelector) {
	const lineage: string[] = [];
	const visited = new Set<string>();
	let currentCommentId: string | null = commentId;

	while (currentCommentId) {
		if (visited.has(currentCommentId)) break;
		visited.add(currentCommentId);

		const comment = await findCommentById(currentCommentId, {
			id: true,
			parentCommentId: true,
		});
		if (!comment) break;

		lineage.push(comment.id);
		currentCommentId = comment.parentCommentId;
	}

	if (lineage.length === 0) return [];

	const reversedLineage = [...lineage].reverse();
	const comments = await prisma.comment.findMany({
		where: {
			id: {
				in: reversedLineage,
			},
		},
		select: selectors,
	});
	const commentsById = new Map(comments.map((comment) => [comment.id, comment]));
	return reversedLineage
		.map((lineageCommentId) => commentsById.get(lineageCommentId))
		.filter(Boolean);
}

export async function editCommentContentById(
	commentId: string,
	updatedContent: string,
): Promise<Partial<Comment>> {
	const updatedComment = await prisma.comment.update({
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

	return updatedComment;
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

export async function findCommentsByAuthorId(
	authorId: string,
	pageNumber: number,
	pageLimit: number,
	orderBy: TCommentOrderByColumn,
	selectors?: TCommentSelector,
) {
	const comments = await prisma.comment.findMany({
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

	return comments;
}

export async function findCommentsByPostId(postId: string, selectors?: TCommentSelector) {
	const comments = await prisma.comment.findMany({
		where: {
			postId,
		},
		select: selectors,
		orderBy: {
			createdAt: 'desc',
		},
	});

	return comments;
}

export async function findPaginatedCommentsByPostId(
	postId: string,
	parentCommentId: string | null,
	pageNumber: number,
	pageLimit: number,
	selectors?: TCommentSelector,
) {
	const comments = await prisma.comment.findMany({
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

	return comments;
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
): Promise<Comment> {
	const newComment = await prisma.comment.create({
		data: {
			authorId,
			postId,
			content,
			parentCommentId,
		},
	});

	if (parentCommentId) {
		await updateParentCommentReplyCount(parentCommentId);
	}

	await updatePostCommentCount(postId);

	return newComment;
}
