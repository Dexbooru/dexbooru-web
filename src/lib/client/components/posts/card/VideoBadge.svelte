<script lang="ts">
	import PlaySolid from 'flowbite-svelte-icons/PlaySolid.svelte';
	import Badge from 'flowbite-svelte/Badge.svelte';

	type Props = {
		videoUrls?: string[];
	};

	let { videoUrls = [] }: Props = $props();
</script>

{#if videoUrls.length > 0}
	<Badge color="gray" class="pointer-events-none absolute top-2 right-2 z-10 gap-1">
		<PlaySolid class="h-3 w-3" />
		Video
	</Badge>
{/if}
