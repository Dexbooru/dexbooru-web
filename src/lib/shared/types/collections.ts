import type { Prisma } from '#generated/prisma/browser.ts';
import type { TPageLoadPost, TPost } from './posts';

export const PUBLIC_POST_COLLECTION_SELECT = {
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

export type TCollectionListItem = Prisma.PostCollectionGetPayload<{
	select: typeof PUBLIC_POST_COLLECTION_SELECT;
}>;

export type TPostCollection<TPostItem = TPageLoadPost> = Omit<TCollectionListItem, 'posts'> & {
	posts: TPostItem[];
};

export type TCollectionPaginationData = {
	collections: TCollectionListItem[];
	pageNumber: number;
	orderBy: TCollectionOrderByColumn;
	ascending: boolean;
};

export type TUpdateCollectionBody = {
	title: string;
	description: string;
};

export type TCollectionHiddenPageData = {
	nsfwCollections: TCollectionListItem[];
};

export type TCollectionOrderByColumn = 'createdAt' | 'updatedAt';

export type { TPost };
