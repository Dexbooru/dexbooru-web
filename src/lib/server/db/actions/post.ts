import type { PostModerationStatus, Prisma } from '#generated/prisma/client.ts';
import {
	DELETE_POST_SELECTORS,
	PUBLIC_POST_SELECTORS,
	SIMILARITY_CANDIDATE_SELECTORS,
} from '#lib/server/constants/posts.ts';
import { MAXIMUM_SIMILAR_POSTS_PER_POST } from '#lib/shared/constants/posts.ts';
import type { TPostOrderByColumn } from '#lib/shared/types/posts.ts';
import prisma from '../prisma';
import { indexPayloadsById } from '../payloadId';
import {
	buildSimilaritySeed,
	buildSimilarityWhereInput,
	isSimilaritySeedEmpty,
	scoreAndRankSimilarityCandidates,
	shouldSkipSimilarityForSafeMode,
} from '#lib/server/helpers/postSimilarity.ts';
import type {
	TSimilarityPreferences,
	TSimilaritySourceFields,
} from '#lib/server/types/postSimilarity.ts';
import { decrementArtistPostCount, incrementArtistPostCount } from './artist';
import { decrementTagPostCount, incrementTagPostCount } from './tag';

type TPostSelect = Prisma.PostSelect;

export async function hasUserLikedPost(userId: string, postId: string) {
	const post = await prisma.post.findFirst({
		where: {
			id: postId,
			likedBy: {
				some: {
					id: userId,
				},
			},
		},
	});
	return !!post;
}

export async function deletePostById(postId: string) {
	const deletedPost = await prisma.post.delete({
		where: {
			id: postId,
		},
		select: DELETE_POST_SELECTORS,
	});

	await decrementTagPostCount(deletedPost.tags.map((tag) => tag.name));
	await decrementArtistPostCount(deletedPost.artists.map((artist) => artist.name));

	return deletedPost;
}

export async function updatePost(
	postId: string,
	newData: Prisma.PostUpdateInput,
	expectedImageUrls?: string[],
) {
	const updatedPost = await prisma.post.update({
		where: {
			id: postId,
			...(expectedImageUrls && { imageUrls: { equals: expectedImageUrls } }),
		},
		data: {
			...newData,
			updatedAt: new Date(),
		},
	});
	return updatedPost;
}

export async function findPostsByPage<S extends TPostSelect>(
	pageNumber: number,
	pageLimit: number,
	orderBy: TPostOrderByColumn,
	ascending: boolean,
	selectors: S,
	moderationStatus?: PostModerationStatus[],
) {
	return await prisma.post.findMany({
		where: {
			moderationStatus: moderationStatus
				? { in: moderationStatus }
				: { in: ['PENDING', 'APPROVED'] },
		},
		select: selectors,
		skip: pageNumber * pageLimit,
		take: pageLimit,
		orderBy: {
			[orderBy]: ascending ? 'asc' : 'desc',
		},
	});
}

export async function findPostByIdWithUpdatedViewCount<S extends TPostSelect>(
	postId: string,
	selectors: S,
	moderationStatus?: PostModerationStatus[],
) {
	try {
		return await prisma.post.update({
			relationLoadStrategy: 'join',
			where: {
				id: postId,
				moderationStatus: moderationStatus
					? { in: moderationStatus }
					: { in: ['PENDING', 'APPROVED'] },
			},
			data: {
				views: {
					increment: 1,
				},
			},
			select: selectors,
		});
	} catch {
		return null;
	}
}

export async function findPostById<S extends TPostSelect>(
	postId: string,
	selectors: S,
	moderationStatus?: PostModerationStatus[],
) {
	return await prisma.post.findUnique({
		relationLoadStrategy: 'join',
		where: {
			id: postId,
			moderationStatus: moderationStatus
				? { in: moderationStatus }
				: { in: ['PENDING', 'APPROVED'] },
		},
		select: selectors,
	});
}

export async function findPostsByIds<S extends TPostSelect>(
	postIds: string[],
	selectors: S,
	moderationStatus?: PostModerationStatus[],
) {
	if (postIds.length === 0) {
		return [];
	}

	return await prisma.post.findMany({
		where: {
			id: { in: postIds },
			moderationStatus: moderationStatus
				? { in: moderationStatus }
				: { in: ['PENDING', 'APPROVED'] },
		},
		select: selectors,
	});
}

export async function findPostsByAuthorId<S extends TPostSelect>(
	pageNumber: number,
	pageLimit: number,
	authorId: string,
	orderBy: TPostOrderByColumn,
	ascending: boolean,
	selectors: S,
	moderationStatus?: PostModerationStatus[],
) {
	return await prisma.post.findMany({
		where: {
			moderationStatus: moderationStatus
				? { in: moderationStatus }
				: { in: ['PENDING', 'APPROVED'] },
			OR: [
				{
					authorId,
				},
				{
					author: {
						username: authorId,
					},
				},
			],
		},
		skip: pageNumber * pageLimit,
		take: pageLimit,
		orderBy: {
			[orderBy]: ascending ? 'asc' : 'desc',
		},
		select: selectors,
	});
}

export async function likePostById(
	postId: string,
	action: 'like' | 'dislike',
	userId: string,
): Promise<boolean> {
	const updatedPost = await prisma.post.update({
		where: {
			id: postId,
		},
		data: {
			updatedAt: new Date(),
			likes: action === 'like' ? { increment: 1 } : { decrement: 1 },
			likedBy: {
				...(action === 'like' && {
					connect: {
						id: userId,
					},
				}),
				...(action === 'dislike' && {
					disconnect: {
						id: userId,
					},
				}),
			},
		},
	});

	return !!updatedPost;
}

export async function createPost(
	sourceLink: string,
	description: string,
	isNsfw: boolean,
	tags: string[],
	artists: string[],
	imageUrls: string[],
	imageWidths: number[],
	imageHeights: number[],
	imageHashes: string[],
	authorId: string,
	videoUrls: string[] = [],
) {
	const newPost = await prisma.post.create({
		data: {
			sourceLink,
			description,
			authorId,
			imageUrls,
			imageHashes,
			imageHeights,
			imageWidths,
			videoUrls,
			isNsfw,
			artists: {
				connectOrCreate: artists.map((artist) => {
					return {
						where: { name: artist },
						create: { name: artist },
					};
				}),
			},
			artistString: artists.toSorted().join(','),
			tags: {
				connectOrCreate: tags.map((tag) => {
					return {
						where: { name: tag },
						create: { name: tag },
					};
				}),
			},
			tagString: tags.toSorted().join(','),
		},
		select: PUBLIC_POST_SELECTORS,
	});

	incrementTagPostCount(tags);
	incrementArtistPostCount(artists);

	return newPost;
}

export async function findTotalPostCount() {
	return await prisma.post.count();
}

export async function findDuplicatePosts<S extends TPostSelect>(
	hashes: string[],
	limit: number,
	selectors: S,
) {
	return await prisma.post.findMany({
		where: {
			imageHashes: {
				hasSome: hashes,
			},
		},
		select: selectors,
		take: limit,
	});
}

type TFindSimilarPostsInput<S extends TPostSelect & { id: true }> = {
	postId: string;
	tagString: string;
	artistString: string;
	isNsfw: boolean;
	sources: TSimilaritySourceFields[];
	preferences: TSimilarityPreferences;
	selectors: S;
};

const MAXIMUM_SIMILARITY_CANDIDATE_POSTS = MAXIMUM_SIMILAR_POSTS_PER_POST * 50;

export async function findSimilarPosts<S extends TPostSelect & { id: true }>(
	input: TFindSimilarPostsInput<S>,
) {
	const seed = buildSimilaritySeed(input.tagString, input.artistString, input.sources);

	if (shouldSkipSimilarityForSafeMode(input.isNsfw, input.preferences.browseInSafeMode)) {
		return {
			posts: [] as Prisma.PostGetPayload<{ select: S }>[],
			similarities: {} as Record<string, number>,
		};
	}
	if (isSimilaritySeedEmpty(seed)) {
		return {
			posts: [] as Prisma.PostGetPayload<{ select: S }>[],
			similarities: {} as Record<string, number>,
		};
	}

	const similarPosts = await prisma.post.findMany({
		where: buildSimilarityWhereInput({
			postId: input.postId,
			isNsfw: input.isNsfw,
			seed,
			preferences: input.preferences,
		}),
		select: SIMILARITY_CANDIDATE_SELECTORS,
		orderBy: {
			createdAt: 'desc',
		},
		take: MAXIMUM_SIMILARITY_CANDIDATE_POSTS,
	});

	const targetFeatures = {
		tags: seed.tags,
		artists: seed.artists,
		sources: input.sources,
	};
	const { sortedIds: sortedIdsByScore, similarityMap } = scoreAndRankSimilarityCandidates(
		targetFeatures,
		similarPosts,
		MAXIMUM_SIMILAR_POSTS_PER_POST,
	);

	if (sortedIdsByScore.length === 0) {
		return {
			posts: [] as Prisma.PostGetPayload<{ select: S }>[],
			similarities: {} as Record<string, number>,
		};
	}

	const selectedPosts = await prisma.post.findMany({
		where: {
			AND: [
				{
					id: {
						in: sortedIdsByScore,
					},
				},
				buildSimilarityWhereInput({
					postId: input.postId,
					isNsfw: input.isNsfw,
					seed,
					preferences: input.preferences,
				}),
			],
		},
		select: {
			...input.selectors,
			id: true as const,
		},
	});

	const postsById = indexPayloadsById(selectedPosts);
	const filteredSimilarPosts = sortedIdsByScore
		.map((postId) => postsById.get(postId))
		.filter((post): post is (typeof selectedPosts)[number] => !!post);
	return {
		posts: filteredSimilarPosts,
		similarities: similarityMap,
	};
}

export async function findAdvancedSearchPosts(ormQuery: Prisma.PostFindManyArgs) {
	return await prisma.post.findMany(ormQuery);
}
