import type {
	TCollectionListItem,
	TCollectionPaginationData,
} from '#lib/shared/types/collections.ts';
import { get } from 'svelte/store';
import type { TCollectionOrderByColumn } from '../../shared/types/collections';
import { ORDER_BY_TRANSLATION_MAP } from '../constants/collections';
import {
	getAuthenticatedUserPreferences,
	getCollectionPage,
	getCollectionPaginationData,
	getHiddenCollectionsPage,
	getNsfwCollectionPage,
	getOriginalCollectionPage,
} from './context';

export const generateCollectionWrapperMetadata = (
	pageNumber: number,
	orderBy: TCollectionOrderByColumn,
	ascending: boolean,
	collections: TCollectionListItem[],
) => {
	const title = `Collections - Page ${pageNumber + 1}`;
	let description = '';

	const orderTranslationOptions = ORDER_BY_TRANSLATION_MAP[orderBy];
	const matchingOrderTranslationOption = orderTranslationOptions.find((translationOption) =>
		translationOption.isActive(orderBy, ascending),
	);

	if (matchingOrderTranslationOption) {
		description = `${collections.length} post collection(s) sorted by the ${matchingOrderTranslationOption.label} criterion`;
	}

	return { title, description };
};

export const updateCollectionStores = (
	updateCollectionPaginationData: TCollectionPaginationData,
) => {
	const userPreferences = get(getAuthenticatedUserPreferences());
	const { browseInSafeMode } = userPreferences;

	const nsfwCollections: TCollectionListItem[] = [];
	const displayCollections: TCollectionListItem[] = [];
	for (const collection of updateCollectionPaginationData.collections) {
		let canDisplayPost: boolean;

		if (browseInSafeMode && collection.isNsfw) {
			nsfwCollections.push(collection);
			canDisplayPost = false;
		} else {
			canDisplayPost = true;
		}

		if (canDisplayPost) {
			displayCollections.push(collection);
		}
	}

	const collectionPaginationData = getCollectionPaginationData();
	const collectionsPage = getCollectionPage();
	const originalCollectionsPage = getOriginalCollectionPage();
	const nsfwCollectionsPage = getNsfwCollectionPage();
	const hiddenCollectionsPage = getHiddenCollectionsPage();

	collectionPaginationData.set(updateCollectionPaginationData);
	collectionsPage.set(displayCollections);
	originalCollectionsPage.set(displayCollections);
	nsfwCollectionsPage.set(nsfwCollections);
	hiddenCollectionsPage.set({
		nsfwCollections: nsfwCollections,
	});
};
