import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
	mockPostActions,
	mockControllerHelpers,
	mockSessionHelpers,
	mockUserActions,
	mockArtistActions,
	mockPostSourceActions,
	mockTagActions,
} from '../../../../mocks';
import {
	handleGetPost,
	handleGetPosts,
	handleGetPostsByAuthor,
	handleGetPostsWithArtistName,
	handleGetPostsWithCharacterName,
	handleGetPostsWithSourceTitle,
	handleGetPostsWithTagName,
} from '#lib/server/controllers/posts/index.ts';
import type { RequestEvent } from '@sveltejs/kit';
import type { Prisma } from '#generated/prisma/client.ts';

type TPostBase = Prisma.PostGetPayload<{
	select: { id: true; tagString: true; artistString: true };
}>;

const hydrateMockPost = <T extends { tagString: string; artistString: string }>(post: T) => ({
	...post,
	tags: post.tagString
		.split(',')
		.map((name) => name.trim())
		.filter((name) => name.length > 0)
		.map((name) => ({ name })),
	artists: post.artistString
		.split(',')
		.map((name) => name.trim())
		.filter((name) => name.length > 0)
		.map((name) => ({ name })),
});

describe('post retrieval controllers', () => {
	const mockUser = { id: 'u1', username: 'testuser', role: 'USER' };
	const mockEvent = {
		locals: { user: mockUser },
		url: new URL('http://localhost'),
		request: {
			headers: new Headers(),
		},
	} as unknown as RequestEvent;

	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('handleGetPost', () => {
		it('should return cached post if available', async () => {
			const mockPost = { id: 'p1', tagString: 't1', artistString: 'a1' } as TPostBase;
			mockSessionHelpers.getRemoteResponseFromCache.mockResolvedValue(mockPost);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({ pathParams: { postId: 'p1' }, urlSearchParams: {} });
				},
			);

			await handleGetPost(mockEvent, 'api-route');

			expect(mockControllerHelpers.createSuccessResponse).toHaveBeenCalledWith(
				'api-route',
				expect.any(String),
				hydrateMockPost(mockPost),
			);
		});

		it('should fetch from DB and cache if not in cache', async () => {
			const mockPost = { id: 'p1', tagString: 't1', artistString: 'a1' } as TPostBase;
			mockSessionHelpers.getRemoteResponseFromCache.mockResolvedValue(null);
			mockPostActions.findPostById.mockResolvedValue(mockPost);
			mockPostActions.findSimilarPosts.mockResolvedValue({ posts: [], similarities: {} });
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({ pathParams: { postId: 'p1' }, urlSearchParams: {} });
				},
			);

			await handleGetPost(mockEvent, 'api-route');

			expect(mockPostActions.findPostById).toHaveBeenCalledWith('p1', expect.any(Object));
			expect(mockSessionHelpers.cacheResponseRemotely).toHaveBeenCalledWith(
				'post-p1',
				hydrateMockPost(mockPost),
				expect.any(Number),
			);
		});

		it('should cache a not-found sentinel and surface a not-found response', async () => {
			mockSessionHelpers.getRemoteResponseFromCache.mockResolvedValue(null);
			mockPostActions.findPostById.mockResolvedValue(null);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _handlerType, _schema, callback) => {
					return await callback({ pathParams: { postId: 'missing' }, urlSearchParams: {} });
				},
			);

			await handleGetPost(mockEvent, 'api-route');

			expect(mockSessionHelpers.cacheResponseRemotely).toHaveBeenCalledWith(
				'post-missing',
				{ notFound: true },
				expect.any(Number),
			);
			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalled();
		});

		it('should honor a cached not-found sentinel without hitting the DB', async () => {
			mockSessionHelpers.getRemoteResponseFromCache.mockResolvedValue({ notFound: true });
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _handlerType, _schema, callback) => {
					return await callback({ pathParams: { postId: 'missing' }, urlSearchParams: {} });
				},
			);

			await handleGetPost(mockEvent, 'api-route');

			expect(mockPostActions.findPostById).not.toHaveBeenCalled();
			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalled();
		});

		it('should not cache privileged rejected posts under the public key', async () => {
			const privilegedPost = {
				id: 'p-rejected',
				tagString: 't1',
				artistString: 'a1',
				authorId: 'u1',
			} as TPostBase & { authorId: string };
			mockSessionHelpers.getRemoteResponseFromCache.mockResolvedValue(null);
			mockPostActions.findPostById
				.mockResolvedValueOnce(null)
				.mockResolvedValueOnce({ authorId: 'u1' })
				.mockResolvedValueOnce(privilegedPost);
			mockPostActions.findSimilarPosts.mockResolvedValue({ posts: [], similarities: {} });
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _handlerType, _schema, callback) => {
					return await callback({
						pathParams: { postId: 'p-rejected' },
						urlSearchParams: {},
					});
				},
			);

			await handleGetPost(mockEvent, 'api-route');

			expect(mockSessionHelpers.cacheResponseRemotely).not.toHaveBeenCalledWith(
				'post-p-rejected',
				expect.anything(),
				expect.any(Number),
			);
			expect(mockControllerHelpers.createSuccessResponse).toHaveBeenCalledWith(
				'api-route',
				expect.any(String),
				hydrateMockPost(privilegedPost),
			);
		});
	});

	describe('handleGetPosts', () => {
		it('should successfully fetch general posts', async () => {
			const mockPosts = [{ id: 'p1', tagString: 't1', artistString: 'a1' } as TPostBase];
			mockSessionHelpers.getRemoteResponseFromCache.mockResolvedValue(null);
			mockPostActions.findPostsByPage.mockResolvedValue(mockPosts);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({
						urlSearchParams: {
							category: 'general',
							pageNumber: 0,
							orderBy: 'createdAt',
							ascending: false,
						},
					});
				},
			);

			await handleGetPosts(mockEvent, 'api-route');

			expect(mockPostActions.findPostsByPage).toHaveBeenCalled();
			expect(mockControllerHelpers.createSuccessResponse).toHaveBeenCalled();
		});

		it('should successfully fetch liked posts for authenticated user', async () => {
			const mockPosts = [{ id: 'p1', tagString: 't1', artistString: 'a1' } as TPostBase];
			mockSessionHelpers.getRemoteResponseFromCache.mockResolvedValue(null);
			mockUserActions.findLikedPostsByAuthorId.mockResolvedValue(mockPosts);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({
						urlSearchParams: {
							category: 'liked',
							pageNumber: 0,
							orderBy: 'createdAt',
							ascending: false,
						},
					});
				},
			);

			await handleGetPosts(mockEvent, 'api-route');

			expect(mockUserActions.findLikedPostsByAuthorId).toHaveBeenCalledWith(
				0,
				expect.any(Number),
				'u1',
				'createdAt',
				false,
				expect.any(Object),
			);
		});
	});

	describe('handleGetPostsByAuthor', () => {
		it('should fetch posts by author username', async () => {
			const mockPosts = [{ id: 'p1', tagString: 't1', artistString: 'a1' } as TPostBase];
			mockSessionHelpers.getRemoteResponseFromCache.mockResolvedValue(null);
			mockPostActions.findPostsByAuthorId.mockResolvedValue(mockPosts);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({
						pathParams: { username: 'user1' },
						urlSearchParams: { pageNumber: 0, orderBy: 'createdAt', ascending: false },
					});
				},
			);

			await handleGetPostsByAuthor(mockEvent, 'api-route');

			expect(mockPostActions.findPostsByAuthorId).toHaveBeenCalledWith(
				0,
				expect.any(Number),
				'user1',
				'createdAt',
				false,
				expect.any(Object),
			);
		});
	});

	describe('handleGetPostsWithArtistName', () => {
		it('should fetch posts by artist name', async () => {
			const mockPosts = [{ id: 'p1', tagString: 't1', artistString: 'a1' } as TPostBase];
			mockSessionHelpers.getRemoteResponseFromCache.mockResolvedValue(null);
			mockArtistActions.findPostsByArtistName.mockResolvedValue(mockPosts);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({
						pathParams: { name: 'artist1' },
						urlSearchParams: { pageNumber: 0, orderBy: 'createdAt', ascending: false },
					});
				},
			);

			await handleGetPostsWithArtistName(mockEvent, 'api-route');

			expect(mockArtistActions.findPostsByArtistName).toHaveBeenCalledWith(
				'artist1',
				0,
				expect.any(Number),
				'createdAt',
				false,
				expect.any(Object),
			);
		});
	});

	describe('handleGetPostsWithTagName', () => {
		it('should fetch posts by tag name', async () => {
			const mockPosts = [{ id: 'p1', tagString: 't1', artistString: 'a1' } as TPostBase];
			mockSessionHelpers.getRemoteResponseFromCache.mockResolvedValue(null);
			mockTagActions.findPostsByTagName.mockResolvedValue(mockPosts);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({
						pathParams: { name: 'tag1' },
						urlSearchParams: { pageNumber: 0, orderBy: 'createdAt', ascending: false },
					});
				},
			);

			await handleGetPostsWithTagName(mockEvent, 'api-route');

			expect(mockTagActions.findPostsByTagName).toHaveBeenCalledWith(
				'tag1',
				0,
				expect.any(Number),
				'createdAt',
				false,
				expect.any(Object),
			);
		});
	});

	describe('handleGetPostsWithCharacterName', () => {
		it('should fetch posts by character name', async () => {
			const mockPosts = [{ id: 'p1', tagString: 't1', artistString: 'a1' } as TPostBase];
			mockSessionHelpers.getRemoteResponseFromCache.mockResolvedValue(null);
			mockPostSourceActions.findPostsByCharacterName.mockResolvedValue(mockPosts);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({
						pathParams: { name: 'goku' },
						urlSearchParams: { pageNumber: 0, orderBy: 'createdAt', ascending: false },
					});
				},
			);

			await handleGetPostsWithCharacterName(mockEvent, 'api-route');

			expect(mockPostSourceActions.findPostsByCharacterName).toHaveBeenCalledWith(
				'goku',
				0,
				expect.any(Number),
				'createdAt',
				false,
				expect.any(Object),
			);
		});
	});

	describe('handleGetPostsWithSourceTitle', () => {
		it('should fetch posts by source title', async () => {
			const mockPosts = [{ id: 'p1', tagString: 't1', artistString: 'a1' } as TPostBase];
			mockSessionHelpers.getRemoteResponseFromCache.mockResolvedValue(null);
			mockPostSourceActions.findPostsBySourceTitle.mockResolvedValue(mockPosts);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({
						pathParams: { name: 'dragon_ball' },
						urlSearchParams: { pageNumber: 0, orderBy: 'createdAt', ascending: false },
					});
				},
			);

			await handleGetPostsWithSourceTitle(mockEvent, 'api-route');

			expect(mockPostSourceActions.findPostsBySourceTitle).toHaveBeenCalledWith(
				'dragon_ball',
				0,
				expect.any(Number),
				'createdAt',
				false,
				expect.any(Object),
			);
		});
	});
});
