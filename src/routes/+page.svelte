<script lang="ts">
	import { getGlobalSearchResults } from '#lib/client/api/search.ts';
	import ApplicationLogo from '#lib/client/assets/app_logo.webp';
	import SignWaifus from '#lib/client/components/index/SignWaifus.svelte';
	import Searchbar from '#lib/client/components/reusable/Searchbar.svelte';
	import SearchResultsDropdown from '#lib/client/components/search/SearchResultsDropdown.svelte';
	import { SEARCH_DEBOUNCE_TIMEOUT_MS } from '#lib/client/constants/search.ts';
	import { readApiJson } from '#lib/client/helpers/apiJson.ts';
	import { formatNumberWithCommas } from '#lib/client/helpers/posts.ts';
	import { debounce } from '#lib/client/helpers/util.ts';
	import type { TApiResponse } from '#lib/shared/types/api.ts';
	import type { TAppSearchResult } from '#lib/shared/types/search.ts';
	import type { PageData } from './$types';

	type Props = {
		data: PageData;
	};

	let { data }: Props = $props();
	let { collectionCount, userCount, tagCount, artistCount, postCount } = $derived(data);

	let labelSearchResults = $state<TAppSearchResult>({
		tags: [],
		artists: [],
	});

	const handleSearchbarInput = debounce(async (query: unknown) => {
		if ((query as string).length === 0) {
			labelSearchResults = {
				tags: [],
				artists: [],
			};
			return;
		}

		const tokens = (query as string).split(' ');
		const lastToken = tokens[tokens.length - 1];
		const searchResponses = await Promise.all([
			getGlobalSearchResults(lastToken as string, 'tags'),
			getGlobalSearchResults(lastToken as string, 'artists'),
		]);

		if (searchResponses.some((searchResponse) => !searchResponse.ok)) {
			return;
		}

		const tagResponseData = await readApiJson<TApiResponse<TAppSearchResult>>(searchResponses[0]!);
		const artistResponseData = await readApiJson<TApiResponse<TAppSearchResult>>(
			searchResponses[1]!,
		);

		labelSearchResults = {
			tags: tagResponseData.data.tags ?? [],
			artists: artistResponseData.data.artists ?? [],
		};
	}, SEARCH_DEBOUNCE_TIMEOUT_MS);
</script>

<svelte:head>
	<title>Dexbooru - Anime/Manga Imageboard</title>
	<meta property="og:title" content="Dexbooru - Anime/Manga Imageboard" />
	<meta
		property="og:description"
		content="Dexbooru is an anime and manga imageboard. Search for your favorite anime and manga images across {formatNumberWithCommas(
			postCount,
		)} posts, {formatNumberWithCommas(tagCount)} unique tags and {formatNumberWithCommas(
			artistCount,
		)} unique artists."
	/>
	<meta property="og:image" content={ApplicationLogo} />
</svelte:head>

<main
	class="mt-20 mb-20 flex flex-col items-center justify-center px-4 pb-16 text-center md:mt-40 md:mb-0 md:pb-0"
>
	<h1 class="mb-6 text-3xl font-bold text-gray-900 md:text-5xl dark:text-gray-100">
		Dexbooru - Anime/Manga Imageboard
	</h1>
	<form action="/search" method="GET" class="relative flex w-full flex-col items-center">
		<Searchbar
			width="100%"
			isGlobal
			required
			name="query"
			autofocus
			inputElementId="advanced-searchbar"
			placeholder="Search tags, artists, uploaders…"
			queryInputHandler={handleSearchbarInput}
			queryInputClear={() => (labelSearchResults = { tags: [], artists: [] })}
			customClass="w-full max-w-2xl"
		/>
		<SearchResultsDropdown results={labelSearchResults} />
	</form>
	<p class="mt-6 text-sm text-gray-700 md:text-base dark:text-gray-300">
		Serving <span>{formatNumberWithCommas(postCount)} posts</span>,
		<span>{formatNumberWithCommas(tagCount)} tags</span>,
		<span>{formatNumberWithCommas(artistCount)} artists</span>,
		<span>{formatNumberWithCommas(collectionCount)} collections</span>, and
		<span>{formatNumberWithCommas(userCount)} users</span>.
	</p>
	<a
		href="/docs/search-syntax"
		class="mt-4 text-xs text-blue-600 hover:underline md:text-sm dark:text-blue-400"
	>
		Need help searching? Check out our Search Syntax Guide
	</a>

	{#if postCount > 0}
		<SignWaifus {postCount} />
	{/if}
</main>
