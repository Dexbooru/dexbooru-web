<script lang="ts">
	import { page } from '$app/state';
	import { getCollectionPaginationData } from '#lib/client/helpers/context.ts';
	import { buildUrl } from '#lib/client/helpers/urls.ts';
	import { MAXIMUM_POSTS_PER_PAGE } from '#lib/shared/constants/posts.ts';
	import ArrowLeftOutline from 'flowbite-svelte-icons/ArrowLeftOutline.svelte';
	import ArrowRightOutline from 'flowbite-svelte-icons/ArrowRightOutline.svelte';
	import Button from 'flowbite-svelte/Button.svelte';
	import PaginationItem from 'flowbite-svelte/PaginationItem.svelte';
	import { onMount } from 'svelte';

	let previousPageUrl: URL = $state(new URL('http://mock.com'));
	let nextPageUrl: URL = $state(new URL('http://mock.com'));
	let noCollectionsLeft: boolean = $state(false);
	let noCollectionsOnPage: boolean = $state(false);

	const collectionPaginationData = getCollectionPaginationData();

	const postPaginationUnsubscribe = collectionPaginationData.subscribe((paginationData) => {
		if (paginationData) {
			noCollectionsLeft = paginationData.collections.length !== MAXIMUM_POSTS_PER_PAGE;
			noCollectionsOnPage = paginationData.collections.length === 0;

			const previousPageLinkParams = {
				pageNumber: paginationData.pageNumber - 1,
				orderBy: paginationData.orderBy,
				ascending: paginationData.ascending,
			};
			const nextPageLinkParams = {
				pageNumber: paginationData.pageNumber + 1,
				orderBy: paginationData.orderBy,
				ascending: paginationData.ascending,
			};

			previousPageUrl = buildUrl(page.url.pathname, previousPageLinkParams);
			nextPageUrl = buildUrl(page.url.pathname, nextPageLinkParams);
		}
	});

	const firstPageUrl = buildUrl(page.url.pathname, {
		pageNumber: '0',
		orderBy: page.url.searchParams.get('orderBy') ?? 'createdAt',
		ascending: page.url.searchParams.get('ascending') ?? false,
	});

	onMount(() => {
		return () => {
			postPaginationUnsubscribe();
		};
	});
</script>

{#if $collectionPaginationData}
	<div
		id="pagination-container"
		class="flex justify-center space-x-3 {noCollectionsLeft && 'mt-5'}"
	>
		{#if noCollectionsOnPage && !['collections/created'].find( (item) => page.url.href.includes(item) ) && $collectionPaginationData.pageNumber > 0}
			<Button href={firstPageUrl.href} color="blue">Return to page 1</Button>
		{:else}
			{#if ($collectionPaginationData.pageNumber - 1 >= 0 || noCollectionsLeft) && $collectionPaginationData.pageNumber !== 0}
				<PaginationItem
					href={previousPageUrl.href}
					size="large"
					class="previous-page-link flex items-center"
				>
					<ArrowLeftOutline class="mr-2 h-5 w-5" />
					Previous
				</PaginationItem>
			{/if}

			{#if !noCollectionsLeft}
				<PaginationItem
					href={nextPageUrl.href}
					size="large"
					class="next-page-link flex items-center"
				>
					Next
					<ArrowRightOutline class="ml-2 h-5 w-5" />
				</PaginationItem>
			{/if}
		{/if}
	</div>
{/if}
