import {
	ANALYTICS_ARTIST_SELECTORS,
	ANALYTICS_LABEL_SELECTORS,
} from '#lib/server/constants/analytics.ts';
import {
	ANALYTICS_TOP_LIKED_POST_SELECTORS,
	ANALYTICS_TOP_VIEWED_POST_SELECTORS,
} from '#lib/server/constants/posts.ts';
import prisma from '../prisma';

const findTopKMostViewedPosts = async (k: number, lookbackHours: number) => {
	if (k <= 0) return [];

	const lookbackMs = lookbackHours * 60 * 60 * 1000;
	return await prisma.post.findMany({
		select: ANALYTICS_TOP_VIEWED_POST_SELECTORS,
		where: {
			createdAt: {
				gte: new Date(Date.now() - lookbackMs),
			},
		},
		orderBy: {
			views: 'desc',
		},
		take: k,
	});
};

const findTopKMostLikedPosts = async (k: number, lookbackHours: number) => {
	if (k <= 0) return [];

	const lookbackMs = lookbackHours * 60 * 60 * 1000;

	return await prisma.post.findMany({
		select: ANALYTICS_TOP_LIKED_POST_SELECTORS,
		where: {
			createdAt: {
				gte: new Date(Date.now() - lookbackMs),
			},
		},
		orderBy: {
			likes: 'desc',
		},
		take: k,
	});
};

const findTopKPopularTags = async (k: number) => {
	if (k <= 0) return [];

	return await prisma.tag.findMany({
		select: ANALYTICS_LABEL_SELECTORS,
		orderBy: {
			postCount: 'desc',
		},
		take: k,
	});
};

const findTopKPopularArtists = async (k: number) => {
	if (k <= 0) return [];

	return await prisma.artist.findMany({
		select: ANALYTICS_ARTIST_SELECTORS,
		orderBy: {
			postCount: 'desc',
		},
		take: k,
	});
};

export {
	findTopKMostLikedPosts,
	findTopKMostViewedPosts,
	findTopKPopularArtists,
	findTopKPopularTags,
};
