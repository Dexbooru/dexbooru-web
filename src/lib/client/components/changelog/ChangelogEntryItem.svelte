<script lang="ts">
	import {
		buildCommitUrl,
		buildPullRequestUrl,
		CHANGELOG_AUDIENCE_LABELS,
		CHANGELOG_CATEGORY_LABELS,
	} from '#lib/shared/helpers/changelog.ts';
	import type { TChangelogCategory, TChangelogEntry } from '#lib/shared/types/changelog.ts';
	import Badge from 'flowbite-svelte/Badge.svelte';

	type Props = {
		entry: TChangelogEntry;
		repositoryUrl: string;
	};

	let { entry, repositoryUrl }: Props = $props();

	type TBadgeColor = 'green' | 'yellow' | 'indigo' | 'red' | 'purple' | 'blue' | 'gray';

	const CATEGORY_BADGE_COLORS: Record<TChangelogCategory, TBadgeColor> = {
		feature: 'green',
		fix: 'yellow',
		patch: 'indigo',
		security: 'red',
		breaking: 'red',
	};

	const categoryColor = $derived(CATEGORY_BADGE_COLORS[entry.category]);
	const shortCommit = $derived(entry.commit.slice(0, 7));
	const commitUrl = $derived(buildCommitUrl(repositoryUrl, entry.commit));
	const prUrl = $derived(entry.pr ? buildPullRequestUrl(repositoryUrl, entry.pr) : null);
</script>

<li
	class="flex flex-col gap-1.5 rounded-lg border border-gray-100 bg-gray-50/70 px-3 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3 dark:border-gray-700/80 dark:bg-gray-800/60"
>
	<div class="flex min-w-0 flex-1 flex-wrap items-start gap-2">
		<div class="flex shrink-0 items-center gap-1.5 pt-0.5">
			<Badge color={categoryColor} class="text-xs font-medium">
				{CHANGELOG_CATEGORY_LABELS[entry.category]}
			</Badge>
			{#if entry.audience !== 'all'}
				<Badge color={entry.audience === 'admin' ? 'purple' : 'blue'} class="text-xs font-medium">
					{CHANGELOG_AUDIENCE_LABELS[entry.audience]}
				</Badge>
			{/if}
		</div>
		<p class="min-w-0 flex-1 text-sm leading-relaxed text-gray-800 dark:text-gray-200">
			{entry.description}
		</p>
	</div>

	<div class="flex shrink-0 items-center gap-2 text-xs text-gray-500 sm:pt-0.5 dark:text-gray-400">
		<a
			href={commitUrl}
			target="_blank"
			rel="noopener noreferrer"
			class="rounded bg-gray-200/80 px-1.5 py-0.5 font-mono text-gray-700 transition hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
			title="View commit {entry.commit}"
		>
			{shortCommit}
		</a>
		{#if entry.pr && prUrl}
			<a
				href={prUrl}
				target="_blank"
				rel="noopener noreferrer"
				class="font-medium text-blue-600 hover:underline dark:text-blue-400"
				title="View pull request #{entry.pr}"
			>
				#{entry.pr}
			</a>
		{/if}
	</div>
</li>
