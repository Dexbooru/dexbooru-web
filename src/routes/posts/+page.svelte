<script lang="ts">
	import PostsWrapper from '#lib/client/components/posts/container/PostsWrapper.svelte';
	import { ORDER_BY_TRANSLATION_MAP } from '#lib/client/constants/posts.ts';
	import { updatePostStores } from '#lib/client/helpers/posts.ts';
	import type { PageData } from './$types';

	type Props = {
		data: PageData;
	};

	let { data }: Props = $props();

	$effect(() => {
		updatePostStores(data);
	});
</script>

<PostsWrapper
	postsSection="Posts ordered by {ORDER_BY_TRANSLATION_MAP[data.orderBy]?.find(({ isActive }) =>
		isActive?.(data.orderBy, data.ascending),
	)?.label}"
/>
