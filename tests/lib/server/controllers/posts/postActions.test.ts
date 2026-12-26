import { describe, it, expect, beforeEach, vi } from 'vitest';
import { handleDeletePost } from '#lib/server/controllers/posts/deletePost.ts';
import { handleLikePost } from '#lib/server/controllers/posts/likePost.ts';
import { handleUpdatePost } from '#lib/server/controllers/posts/updatePost.ts';
import { handleCheckForDuplicatePosts } from '#lib/server/controllers/posts/checkDuplicatePosts.ts';
import {
	mockPostActions,
	mockControllerHelpers,
	mockS3Actions,
	mockSessionHelpers,
} from '../../../../mocks';
import type { RequestEvent } from '@sveltejs/kit';
import { Prisma } from '#generated/prisma/client.ts';

type TPostWithAuthor = Prisma.PostGetPayload<{
	select: { id: true; imageUrls: true; author: { select: { id: true } } };
}>;
type TPostBase = Prisma.PostGetPayload<{
	select: {
		id: true;
		authorId: true;
		description: true;
		imageUrls: true;
		imageHeights: true;
		imageWidths: true;
	};
}>;
type TDuplicatePost = Prisma.PostGetPayload<{ select: { id: true } }>;

describe('post action controllers', () => {
	const mockUser = { id: 'u1', username: 'testuser', role: 'USER' };
	const mockEvent = {
		locals: { user: mockUser },
		url: new URL('http://localhost'),
		request: {
			headers: new Headers(),
		},
		getClientAddress: () => '127.0.0.1',
	} as unknown as RequestEvent;

	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('handleDeletePost', () => {
		it('should successfully delete post if user is author', async () => {
			const mockPost = {
				id: 'p1',
				imageUrls: ['url1'],
				author: { id: 'u1' },
			} as TPostWithAuthor;
			mockPostActions.findPostById.mockResolvedValue(mockPost);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({ pathParams: { postId: 'p1' } });
				},
			);

			await handleDeletePost(mockEvent);

			expect(mockPostActions.deletePostById).toHaveBeenCalledWith('p1');
			expect(mockS3Actions.deleteBatchFromBucket).toHaveBeenCalled();
			expect(mockControllerHelpers.createSuccessResponse).toHaveBeenCalled();
		});

		it('should return 403 if user is not author', async () => {
			const mockPost = { id: 'p1', imageUrls: [], author: { id: 'u2' } } as TPostWithAuthor;
			mockPostActions.findPostById.mockResolvedValue(mockPost);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({ pathParams: { postId: 'p1' } });
				},
			);

			await handleDeletePost(mockEvent);

			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalledWith(
				'api-route',
				403,
				expect.any(String),
			);
			expect(mockPostActions.deletePostById).not.toHaveBeenCalled();
		});

		it('should return 403 when USER tries to delete a post authored by site OWNER (IDOR regression)', async () => {
			const mockPost = {
				id: 'p1',
				imageUrls: [],
				author: { id: 'owner-user-id' },
			} as TPostWithAuthor;
			mockPostActions.findPostById.mockResolvedValue(mockPost);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _handlerType, _schema, callback) => {
					return await callback({ pathParams: { postId: 'p1' } });
				},
			);

			await handleDeletePost(mockEvent);

			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalledWith(
				'api-route',
				403,
				expect.any(String),
			);
			expect(mockPostActions.deletePostById).not.toHaveBeenCalled();
		});

		it('should allow MODERATOR to delete another user post', async () => {
			const modEvent = {
				...mockEvent,
				locals: { user: { id: 'm1', username: 'mod', role: 'MODERATOR' } },
			} as unknown as RequestEvent;
			const mockPost = {
				id: 'p1',
				imageUrls: [],
				author: { id: 'u2' },
			} as TPostWithAuthor;
			mockPostActions.findPostById.mockResolvedValue(mockPost);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _handlerType, _schema, callback) => {
					return await callback({ pathParams: { postId: 'p1' } });
				},
			);

			await handleDeletePost(modEvent);

			expect(mockPostActions.deletePostById).toHaveBeenCalledWith('p1');
			expect(mockControllerHelpers.createSuccessResponse).toHaveBeenCalled();
		});

		it('should allow OWNER to delete another user post', async () => {
			const ownerEvent = {
				...mockEvent,
				locals: { user: { id: 'o1', username: 'owner', role: 'OWNER' } },
			} as unknown as RequestEvent;
			const mockPost = {
				id: 'p1',
				imageUrls: [],
				author: { id: 'u2' },
			} as TPostWithAuthor;
			mockPostActions.findPostById.mockResolvedValue(mockPost);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _handlerType, _schema, callback) => {
					return await callback({ pathParams: { postId: 'p1' } });
				},
			);

			await handleDeletePost(ownerEvent);

			expect(mockPostActions.deletePostById).toHaveBeenCalledWith('p1');
			expect(mockControllerHelpers.createSuccessResponse).toHaveBeenCalled();
		});
	});

	describe('handleLikePost', () => {
		it('should successfully like a post', async () => {
			mockPostActions.findPostById.mockResolvedValue({ id: 'p1' } as TPostBase);
			mockPostActions.likePostById.mockResolvedValue(true);
			mockSessionHelpers.getRemoteAssociatedKeys.mockResolvedValue([]);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({ pathParams: { postId: 'p1' }, body: { action: 'like' } });
				},
			);

			await handleLikePost(mockEvent);

			expect(mockPostActions.likePostById).toHaveBeenCalledWith('p1', 'like', 'u1');
			expect(mockControllerHelpers.createSuccessResponse).toHaveBeenCalled();
		});
	});

	describe('handleUpdatePost', () => {
		it('should successfully update post description', async () => {
			const mockPost = {
				id: 'p1',
				authorId: 'u1',
				description: 'old',
				imageUrls: [],
				imageHeights: [],
				imageWidths: [],
			} as unknown as TPostBase;
			mockPostActions.findPostById.mockResolvedValue(mockPost);
			mockPostActions.updatePost.mockResolvedValue({
				...mockPost,
				description: 'new',
			} as TPostBase);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({
						pathParams: { postId: 'p1' },
						body: { description: 'new' },
					});
				},
			);

			await handleUpdatePost(mockEvent);

			expect(mockPostActions.updatePost).toHaveBeenCalledWith(
				'p1',
				expect.objectContaining({ description: 'new' }),
				[],
			);
			expect(mockControllerHelpers.createSuccessResponse).toHaveBeenCalled();
		});

		const submitDeletion = async (deletionPostImageUrls: string[]) => {
			mockPostActions.findPostById.mockResolvedValue({
				id: 'p1',
				authorId: 'u1',
				description: 'old',
				imageUrls: ['https://cdn/posts/own_original', 'https://cdn/posts/own_preview'],
				imageHeights: [1, 1],
				imageWidths: [1, 1],
			} as unknown as TPostBase);
			mockS3Actions.deleteBatchFromBucket.mockImplementation(
				async (_bucket: string, urls: string[]) =>
					urls.map(() => ({ $metadata: { httpStatusCode: 204 } })),
			);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _handlerType, _schema, callback) =>
					callback({ pathParams: { postId: 'p1' }, body: { deletionPostImageUrls } }),
			);
			await handleUpdatePost(mockEvent);
		};

		it.each([
			['only foreign images', ['https://cdn/posts/other_original']],
			[
				'a mix of owned and foreign images',
				['https://cdn/posts/own_original', 'https://cdn/posts/other_original'],
			],
			['a different host for an owned key', ['https://evil/posts/own_original']],
		])('should delete nothing when given %s', async (_label, urls) => {
			await submitDeletion(urls);

			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalledWith(
				'api-route',
				400,
				expect.any(String),
			);
			expect(mockS3Actions.deleteBatchFromBucket).not.toHaveBeenCalled();
			expect(mockPostActions.updatePost).not.toHaveBeenCalled();
		});

		it('should delete images that belong to the post', async () => {
			await submitDeletion(['https://cdn/posts/own_original']);

			expect(mockS3Actions.deleteBatchFromBucket).toHaveBeenCalledWith(expect.any(String), [
				'https://cdn/posts/own_original',
			]);
			expect(mockPostActions.updatePost).toHaveBeenCalledWith(
				'p1',
				expect.objectContaining({ imageUrls: ['https://cdn/posts/own_preview'] }),
				['https://cdn/posts/own_original', 'https://cdn/posts/own_preview'],
			);
		});
	});

	describe('posts with videos', () => {
		const post = {
			id: 'p1',
			authorId: 'u1',
			author: { id: 'u1' },
			description: 'old',
			imageUrls: ['a_original', 'a_preview', 'b_original', 'b_preview'],
			imageWidths: [1, 2, 3, 4],
			imageHeights: [5, 6, 7, 8],
			videoUrls: ['a_video', 'b_video'],
		};

		it('deletes the video files along with the post', async () => {
			mockPostActions.findPostById.mockResolvedValue(post);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _handlerType, _schema, callback) =>
					callback({ pathParams: { postId: 'p1' } }),
			);

			await handleDeletePost(mockEvent);

			expect(mockS3Actions.deleteBatchFromBucket).toHaveBeenCalledWith(expect.any(String), [
				...post.imageUrls,
				...post.videoUrls,
			]);
		});

		it('keeps the post when its files cannot be deleted, so it can be retried', async () => {
			mockPostActions.findPostById.mockResolvedValue(post);
			mockS3Actions.deleteBatchFromBucket.mockRejectedValueOnce(new Error('s3 down'));
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _handlerType, _schema, callback) =>
					callback({ pathParams: { postId: 'p1' } }),
			);

			await handleDeletePost(mockEvent);

			expect(mockPostActions.deletePostById).not.toHaveBeenCalled();
			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalledWith(
				'api-route',
				500,
				expect.any(String),
			);
		});

		const removeFirstVideo = async () => {
			mockPostActions.findPostById.mockResolvedValue(post);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _handlerType, _schema, callback) =>
					callback({
						pathParams: { postId: 'p1' },
						body: { deletionPostImageUrls: ['a_original', 'a_preview'] },
					}),
			);
			await handleUpdatePost(mockEvent);
		};

		it.each([
			['the database fails', new Error('db down'), 500],
			[
				'the post changed in the meantime',
				new Prisma.PrismaClientKnownRequestError('stale', { code: 'P2025', clientVersion: '7' }),
				409,
			],
		])('deletes no files when %s', async (_label, error, status) => {
			mockPostActions.updatePost.mockRejectedValueOnce(error);

			await removeFirstVideo();

			expect(mockS3Actions.deleteBatchFromBucket).not.toHaveBeenCalled();
			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalledWith(
				'api-route',
				status,
				expect.any(String),
			);
		});

		it('still saves the edit when removing the old files fails', async () => {
			mockS3Actions.deleteBatchFromBucket.mockRejectedValueOnce(new Error('s3 down'));

			await removeFirstVideo();

			expect(mockPostActions.updatePost).toHaveBeenCalled();
			expect(mockControllerHelpers.createSuccessResponse).toHaveBeenCalled();
		});

		it('removes a video with its poster and keeps the remaining dimensions aligned', async () => {
			mockPostActions.findPostById.mockResolvedValue(post);
			mockS3Actions.deleteBatchFromBucket.mockImplementation(async (_bucket, urls: string[]) =>
				urls.map(() => ({ $metadata: { httpStatusCode: 204 } })),
			);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _handlerType, _schema, callback) =>
					callback({
						pathParams: { postId: 'p1' },
						body: { deletionPostImageUrls: ['a_original', 'a_preview'] },
					}),
			);

			await handleUpdatePost(mockEvent);

			expect(mockS3Actions.deleteBatchFromBucket).toHaveBeenCalledWith(expect.any(String), [
				'a_original',
				'a_preview',
				'a_video',
			]);
			expect(mockPostActions.updatePost).toHaveBeenCalledWith(
				'p1',
				expect.objectContaining({
					imageUrls: ['b_original', 'b_preview'],
					imageWidths: [3, 4],
					imageHeights: [7, 8],
					videoUrls: ['b_video'],
				}),
				post.imageUrls,
			);
		});
	});

	describe('handleCheckForDuplicatePosts', () => {
		it('should return duplicates if found', async () => {
			const mockDuplicates = [{ id: 'p2' } as TDuplicatePost];
			mockPostActions.findDuplicatePosts.mockResolvedValue(mockDuplicates);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({ body: { hashes: ['hash1'] } });
				},
			);

			await handleCheckForDuplicatePosts(mockEvent, 'api-route');

			expect(mockPostActions.findDuplicatePosts).toHaveBeenCalled();
			expect(mockControllerHelpers.createSuccessResponse).toHaveBeenCalledWith(
				'api-route',
				expect.any(String),
				{ duplicatePosts: mockDuplicates },
			);
		});
	});
});
