import type { CollectionModerationStatus, Prisma } from '#generated/prisma/client.ts';
import { PUBLIC_POST_COLLECTION_SELECTORS } from '#lib/server/constants/collections.ts';
import { MAXIMUM_COLLECTIONS_PER_PAGE } from '#lib/shared/constants/collections.ts';
import type { TCollectionOrderByColumn } from '#lib/shared/types/collections.ts';
import prisma from '../prisma';

type TCollectionSelect = Prisma.PostCollectionSelect;

export async function createCollection(data: Prisma.PostCollectionUncheckedCreateInput) {
	const newCollection = await prisma.postCollection.create({
		data,
		select: PUBLIC_POST_COLLECTION_SELECTORS,
	});

	return newCollection;
}

export async function findCollectionById<S extends TCollectionSelect>(
	collectionId: string,
	selectors: S,
) {
	return await prisma.postCollection.findFirst({
		relationLoadStrategy: 'join',
		where: {
			id: collectionId,
		},
		select: selectors,
	});
}

export async function findCollectionsByAuthorId<S extends TCollectionSelect>(
	authorId: string,
	pageNumber: number,
	ascending: boolean,
	orderBy: TCollectionOrderByColumn,
	selectors: S,
) {
	return await prisma.postCollection.findMany({
		where: {
			authorId,
		},
		skip: pageNumber * MAXIMUM_COLLECTIONS_PER_PAGE,
		take: MAXIMUM_COLLECTIONS_PER_PAGE,
		select: selectors,
		orderBy: {
			[orderBy]: ascending ? 'asc' : 'desc',
		},
	});
}

export async function findCollectionsFromIds<S extends TCollectionSelect>(
	collectionIds: string[],
	selectors: S,
) {
	return await prisma.postCollection.findMany({
		where: {
			id: {
				in: collectionIds,
			},
		},
		select: selectors,
	});
}

export async function findCollectionsForPost<S extends TCollectionSelect>(
	postId: string,
	pageNumber: number,
	ascending: boolean,
	orderBy: TCollectionOrderByColumn,
	selectors: S,
) {
	return await prisma.postCollection.findMany({
		where: {
			posts: {
				some: {
					id: postId,
				},
			},
		},
		skip: pageNumber * MAXIMUM_COLLECTIONS_PER_PAGE,
		take: MAXIMUM_COLLECTIONS_PER_PAGE,
		select: selectors,
		orderBy: {
			[orderBy]: ascending ? 'asc' : 'desc',
		},
	});
}

export async function findCollections<S extends TCollectionSelect>(
	pageNumber: number,
	ascending: boolean,
	orderBy: TCollectionOrderByColumn,
	selectors: S,
) {
	return await prisma.postCollection.findMany({
		skip: pageNumber * MAXIMUM_COLLECTIONS_PER_PAGE,
		take: MAXIMUM_COLLECTIONS_PER_PAGE,
		select: selectors,
		orderBy: {
			[orderBy]: ascending ? 'asc' : 'desc',
		},
	});
}

export async function updateCollection(id: string, title: string, description: string) {
	const updatedCollection = await prisma.postCollection.update({
		where: { id },
		data: {
			title,
			description,
			updatedAt: new Date(),
		},
	});

	return updatedCollection;
}

export async function deleteCollectionById(collectionId: string, authorId: string) {
	const deletedCollection = await prisma.postCollection.delete({
		where: {
			id: collectionId,
			authorId,
		},
	});

	return deletedCollection;
}

export async function addPostToCollection(collectionId: string, postId: string) {
	const updatedCollection = await prisma.postCollection.update({
		where: { id: collectionId },
		data: {
			posts: {
				connect: { id: postId },
			},
			updatedAt: new Date(),
		},
	});

	return updatedCollection;
}

export async function removePostFromCollection(collectionId: string, postId: string) {
	const updatedCollection = await prisma.postCollection.update({
		where: { id: collectionId },
		data: {
			posts: {
				disconnect: { id: postId },
			},
			updatedAt: new Date(),
		},
	});

	return updatedCollection;
}

export async function updateCollectionModerationStatus(
	collectionId: string,
	status: CollectionModerationStatus,
) {
	return await prisma.postCollection.update({
		where: {
			id: collectionId,
		},
		data: {
			moderationStatus: status,
			updatedAt: new Date(),
		},
	});
}
