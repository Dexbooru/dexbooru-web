<script lang="ts">
	import { page } from '$app/state';
	import ApplicationLogo from '#lib/client/assets/app_logo.webp';
	import { generateCollectionWrapperMetadata } from '#lib/client/helpers/collections.ts';
	import {
		getCollectionPage,
		getCollectionPaginationData,
		getNsfwCollectionPage,
		getOriginalCollectionPage,
	} from '#lib/client/helpers/context.ts';
	import type {
		TCollectionListItem,
		TCollectionOrderByColumn,
	} from '#lib/shared/types/collections.ts';
	import { onMount } from 'svelte';
	import CollectionsContainer from './CollectionsContainer.svelte';

	type Props = {
		containerTitle: string;
		collections: TCollectionListItem[];
	};

	let { collections, containerTitle }: Props = $props();
	let titleData = $derived.by(() => {
		return generateCollectionWrapperMetadata(
			page.data.pageNumber ?? 0,
			page.data.orderBy as TCollectionOrderByColumn,
			page.data.ascending ?? false,
			collections,
		);
	});

	const collectionPaginationData = getCollectionPaginationData();
	const collectionsPage = getCollectionPage();
	const originalCollectionsPage = getOriginalCollectionPage();
	const nsfwCollectionsPage = getNsfwCollectionPage();

	onMount(() => {
		return () => {
			collectionPaginationData.set(null);
			collectionsPage.set([]);
			originalCollectionsPage.set([]);
			nsfwCollectionsPage.set([]);
		};
	});
</script>

<svelte:head>
	<title>{titleData.title}</title>
	<meta property="og:title" content={titleData.title} />
	<meta property="og:description" content={titleData.description} />
	<meta property="og:image" content={ApplicationLogo} />
</svelte:head>

<CollectionsContainer collectionContainerTitle={containerTitle} />
