<script lang="ts">
	import type { TChangelogRelease } from '$lib/shared/types/changelog';
	import Badge from 'flowbite-svelte/Badge.svelte';
	import ChangelogEntryItem from './ChangelogEntryItem.svelte';

	type Props = {
		release: TChangelogRelease;
		repositoryUrl: string;
		isNew?: boolean;
		anchorLinks?: boolean;
	};

	let { release, repositoryUrl, isNew = false, anchorLinks = false }: Props = $props();

	const anchorId = $derived(`v${release.version}`);
</script>

<section
	id={anchorLinks ? anchorId : undefined}
	class="space-y-3 border-b border-gray-200 pb-5 last:border-b-0 last:pb-0 dark:border-gray-700"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-2">
			{#if anchorLinks}
				<a
					href="#{anchorId}"
					class="text-lg font-semibold text-gray-900 hover:underline dark:text-white"
				>
					v{release.version}
				</a>
			{:else}
				<h3 class="text-lg font-semibold text-gray-900 dark:text-white">
					v{release.version}
				</h3>
			{/if}
			{#if isNew}
				<Badge color="green" class="text-xs font-semibold">New</Badge>
			{/if}
			{#if release.title}
				<span class="text-sm font-medium text-gray-700 dark:text-gray-300">
					— {release.title}
				</span>
			{/if}
		</div>
		<time class="text-xs font-medium text-gray-500 dark:text-gray-400" datetime={release.date}>
			{release.date}
		</time>
	</div>

	{#if release.summary}
		<p class="text-sm text-gray-600 dark:text-gray-300">{release.summary}</p>
	{/if}

	<ul class="space-y-2">
		{#each release.entries as entry (`${entry.commit}-${entry.description}`)}
			<ChangelogEntryItem {entry} {repositoryUrl} />
		{/each}
	</ul>
</section>
