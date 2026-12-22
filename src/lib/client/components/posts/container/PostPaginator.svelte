<script lang="ts">
	import { page } from '$app/state';
	import { getPostPaginationData } from '#lib/client/helpers/context.ts';
	import { buildUrl } from '#lib/client/helpers/urls.ts';
	import { MAXIMUM_POSTS_PER_PAGE } from '#lib/shared/constants/posts.ts';
	import ArrowLeftOutline from 'flowbite-svelte-icons/ArrowLeftOutline.svelte';
	import ArrowRightOutline from 'flowbite-svelte-icons/ArrowRightOutline.svelte';
	import Button from 'flowbite-svelte/Button.svelte';
	import PaginationItem from 'flowbite-svelte/PaginationItem.svelte';
	import { onMount } from 'svelte';

	let previousPageUrl: URL = $state(new URL('http://mock.com'));
	let nextPageUrl: URL = $state(new URL('http://mock.com'));
	let noPostsLeft: boolean = $state(false);
	let noPostsOnPage: boolean = $state(false);

	const postPaginationData = getPostPaginationData();

	const postPaginationUnsubscribe = postPaginationData.subscribe((paginationData) => {
		if (paginationData) {
			noPostsLeft = paginationData.posts.length !== MAXIMUM_POSTS_PER_PAGE;
			noPostsOnPage = paginationData.posts.length === 0;

			const previousPageLinkParams = {
				...(page.url.pathname === '/search' ? { query: page.url.searchParams.get('query') } : {}),
				pageNumber: paginationData.pageNumber - 1,
				orderBy: paginationData.orderBy,
				ascending: paginationData.ascending,
			};
			const nextPageLinkParams = {
				...(page.url.pathname === '/search' ? { query: page.url.searchParams.get('query') } : {}),
				pageNumber: paginationData.pageNumber + 1,
				orderBy: paginationData.orderBy,
				ascending: paginationData.ascending,
			};

			previousPageUrl = buildUrl(page.url.pathname, previousPageLinkParams);
			nextPageUrl = buildUrl(page.url.pathname, nextPageLinkParams);
		}
	});

	const firstPageUrl = buildUrl(page.url.pathname, {
		...(page.url.pathname === '/search' ? { query: page.url.searchParams.get('query') } : {}),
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

{#if $postPaginationData}
	<div id="pagination-container" class="flex flex-wrap justify-center gap-3">
		{#if noPostsOnPage && !['uploaded', 'liked'].find( (item) => page.url.href.includes(item) ) && $postPaginationData.pageNumber > 0}
			<Button href={firstPageUrl.href} color="blue">Return to page 1</Button>
		{:else}
			{#if ($postPaginationData.pageNumber - 1 >= 0 || noPostsLeft) && $postPaginationData.pageNumber !== 0}
				<PaginationItem
					href={previousPageUrl.href}
					size="large"
					class="previous-page-link flex items-center"
				>
					<ArrowLeftOutline class="mr-2 h-5 w-5" />
					Previous
				</PaginationItem>
			{/if}

			{#if !noPostsLeft}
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
