import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mockPrisma } from '../../mocks/prisma';
import { restoreCommentActionMocks } from '../../mocks/db/actions/comment';
import {
	findComments,
	findCommentById,
	findCommentAncestorChain,
	editCommentContentById,
	deleteCommentById,
	createComment,
} from '#lib/server/db/actions/comment.ts';

describe('comment actions', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		restoreCommentActionMocks();
	});

	describe('findComments', () => {
		it('should call prisma.comment.findMany with correct arguments', async () => {
			const pageNumber = 1;
			const orderBy = 'createdAt';
			const ascending = false;
			mockPrisma.comment.findMany.mockResolvedValue([]);

			await findComments(pageNumber, orderBy, ascending, { id: true });

			expect(mockPrisma.comment.findMany).toHaveBeenCalledWith({
				select: { id: true },
				skip: pageNumber * 35,
				take: 35,
				orderBy: { [orderBy]: 'desc' },
			});
		});
	});

	describe('findCommentById', () => {
		it('should call prisma.comment.findFirst with correct arguments', async () => {
			const commentId = 'comm1';
			const mockComment = { id: commentId, content: 'test' };
			mockPrisma.comment.findFirst.mockResolvedValue(mockComment);

			const result = await findCommentById(commentId, { id: true, content: true });

			expect(result).toEqual(mockComment);
			expect(mockPrisma.comment.findFirst).toHaveBeenCalledWith({
				relationLoadStrategy: 'join',
				where: { id: commentId },
				select: { id: true, content: true },
			});
		});
	});

	describe('findCommentAncestorChain', () => {
		it('walks parents and returns the selected chain from root to target', async () => {
			mockPrisma.comment.findFirst
				.mockResolvedValueOnce({ id: 'child', parentCommentId: 'parent' })
				.mockResolvedValueOnce({ id: 'parent', parentCommentId: null });
			mockPrisma.comment.findMany.mockResolvedValue([
				{ id: 'parent', content: 'root' },
				{ id: 'child', content: 'reply' },
			]);

			const chain = await findCommentAncestorChain('child', { id: true, content: true });

			expect(chain).toEqual([
				{ id: 'parent', content: 'root' },
				{ id: 'child', content: 'reply' },
			]);
			expect(mockPrisma.comment.findMany).toHaveBeenCalledWith({
				where: { id: { in: ['parent', 'child'] } },
				select: { id: true, content: true },
			});
		});

		it('returns an empty chain when the target comment is missing', async () => {
			mockPrisma.comment.findFirst.mockResolvedValue(null);

			await expect(findCommentAncestorChain('missing', { id: true })).resolves.toEqual([]);
			expect(mockPrisma.comment.findMany).not.toHaveBeenCalled();
		});
	});

	describe('editCommentContentById', () => {
		it('should call prisma.comment.update with correct arguments', async () => {
			const commentId = 'comm1';
			const updatedContent = 'new content';
			mockPrisma.comment.update.mockResolvedValue({ id: commentId, content: updatedContent });

			await editCommentContentById(commentId, updatedContent);

			expect(mockPrisma.comment.update).toHaveBeenCalledWith({
				where: { id: commentId },
				data: {
					content: updatedContent,
					updatedAt: expect.any(Date),
				},
				select: {
					id: true,
					content: true,
					updatedAt: true,
				},
			});
		});
	});

	describe('deleteCommentById', () => {
		it('should call prisma.comment.delete and update parent/post counts', async () => {
			const commentId = 'comm1';
			const postId = 'post1';
			const parentCommentId = 'parent1';
			mockPrisma.comment.delete.mockResolvedValue({ id: commentId, parentCommentId });

			await deleteCommentById(commentId, postId);

			expect(mockPrisma.comment.delete).toHaveBeenCalledWith({
				where: { id: commentId },
			});
			expect(mockPrisma.comment.update).toHaveBeenCalledWith({
				where: { id: parentCommentId },
				data: { replyCount: { decrement: 1 } },
			});
			expect(mockPrisma.post.update).toHaveBeenCalledWith({
				where: { id: postId },
				data: { commentCount: { decrement: 1 } },
			});
		});
	});

	describe('createComment', () => {
		it('should call prisma.comment.create and update counts', async () => {
			const authorId = 'user1';
			const postId = 'post1';
			const content = 'content';
			const parentCommentId = 'parent1';
			mockPrisma.comment.create.mockResolvedValue({ id: 'new-comm' });

			await createComment(authorId, postId, content, parentCommentId);

			expect(mockPrisma.comment.create).toHaveBeenCalledWith({
				data: {
					authorId,
					postId,
					content,
					parentCommentId,
				},
				select: expect.any(Object),
			});
			expect(mockPrisma.comment.update).toHaveBeenCalledWith({
				where: { id: parentCommentId },
				data: { replyCount: { increment: 1 } },
			});
			expect(mockPrisma.post.update).toHaveBeenCalledWith({
				where: { id: postId },
				data: { commentCount: { increment: 1 } },
			});
		});
	});
});
