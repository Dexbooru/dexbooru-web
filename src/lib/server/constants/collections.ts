import type { Prisma } from '#generated/prisma/client.ts';
import type { DefaultArgs } from '@prisma/client/runtime/client';

export const PUBLIC_POST_COLLECTION_SELECTORS: Prisma.PostCollectionSelect<DefaultArgs> = {
	id: true,
	title: true,
	description: true,
	thumbnailImageUrls: true,
	authorId: true,
	isNsfw: true,
	moderationStatus: true,
	createdAt: true,
	updatedAt: true,
	author: {
		select: {
			id: true,
			username: true,
			profilePictureUrl: true,
		},
	},
	posts: {
		select: {
			id: true,
		},
	},
};
