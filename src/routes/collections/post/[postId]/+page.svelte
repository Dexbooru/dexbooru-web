<script lang="ts">
	import CollectionsWrapper from '#lib/client/components/collections/container/CollectionsWrapper.svelte';
	import { ORDER_BY_TRANSLATION_MAP } from '#lib/client/constants/collections.ts';
	import { updateCollectionStores } from '#lib/client/helpers/collections.ts';
	import type { PageData } from './$types';

	type Props = {
		data: PageData;
	};

	let { data }: Props = $props();

	$effect(() => {
		updateCollectionStores(data);
	});
</script>

<CollectionsWrapper
	containerTitle="Collections for this post ordered by {ORDER_BY_TRANSLATION_MAP[
		data.orderBy
	]?.find(({ isActive }) => isActive?.(data.orderBy, data.ascending))
		?.label} - Page {data.pageNumber + 1}"
	collections={data.collections}
/>
