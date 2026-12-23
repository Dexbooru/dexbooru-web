import type { Prisma } from '#generated/prisma/client.ts';

export const PUBLIC_POST_COLLECTION_SELECTORS = {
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
} as const satisfies Prisma.PostCollectionSelect;

export type PublicCollectionPayload = Prisma.PostCollectionGetPayload<{
	select: typeof PUBLIC_POST_COLLECTION_SELECTORS;
}>;
