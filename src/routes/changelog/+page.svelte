<script lang="ts">
	import { markChangelogVersionSeen } from '#lib/client/api/changelog.ts';
	import ChangelogReleaseSection from '#lib/client/components/changelog/ChangelogReleaseSection.svelte';
	import { setStoredLastSeenChangelogVersion } from '#lib/client/helpers/changelogStorage.ts';
	import {
		getAuthenticatedUser,
		getAuthenticatedUserPreferences,
		getChangelog,
	} from '#lib/client/helpers/context.ts';
	import {
		CHANGELOG_AUDIENCE_LABELS,
		CHANGELOG_CATEGORY_LABELS,
	} from '#lib/shared/helpers/changelog.ts';
	import {
		CHANGELOG_CATEGORIES,
		type TChangelogAudience,
		type TChangelogCategory,
	} from '#lib/shared/types/changelog.ts';
	import Badge from 'flowbite-svelte/Badge.svelte';
	import Button from 'flowbite-svelte/Button.svelte';
	import { onMount } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import type { PageData } from './$types';

	type Props = {
		data: PageData;
	};

	let { data }: Props = $props();

	const changelog = getChangelog();
	const user = getAuthenticatedUser();
	const userPreferences = getAuthenticatedUserPreferences();

	const buildFilterUrl = (params: {
		page?: number;
		category?: TChangelogCategory | null;
		audience?: TChangelogAudience | null;
	}) => {
		const nextCategory = params.category === undefined ? data.selectedCategory : params.category;
		const nextAudience = params.audience === undefined ? data.selectedAudience : params.audience;
		const nextPage = params.page ?? 1;

		const query = new SvelteURLSearchParams();
		if (nextCategory) query.set('category', nextCategory);
		if (nextAudience) query.set('audience', nextAudience);
		if (nextPage > 1) query.set('page', String(nextPage));

		const queryString = query.toString();
		return queryString ? `/changelog?${queryString}` : '/changelog';
	};

	onMount(() => {
		const currentVersion = data.currentVersion;
		setStoredLastSeenChangelogVersion(currentVersion);

		if ($changelog.hasUnread) {
			changelog.update((state) => ({
				...state,
				hasUnread: false,
				unseenReleases: [],
				totalUnseenCount: 0,
			}));

			if ($user) {
				userPreferences.update((prefs) => ({
					...prefs,
					lastSeenChangelogVersion: currentVersion,
				}));
				void markChangelogVersionSeen(currentVersion).catch(() => {
					// Best-effort persistence on visiting /changelog.
				});
			}
		}
	});
</script>

<svelte:head>
	<title>Changelog - Dexbooru</title>
</svelte:head>

<main class="mx-auto w-full max-w-4xl px-4 py-8">
	<div
		class="mb-6 flex flex-col gap-3 border-b border-gray-200 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-gray-700"
	>
		<div>
			<div class="flex items-center gap-2.5">
				<h1 class="text-2xl font-bold text-gray-900 dark:text-white">Changelog</h1>
				<Badge color="blue" class="text-xs font-semibold">v{data.currentVersion}</Badge>
			</div>
			<p class="mt-1 text-sm text-gray-600 dark:text-gray-300">
				Release history, new features, bug fixes, and improvements for Dexbooru.
			</p>
		</div>
	</div>

	<div class="mb-6 space-y-3">
		<div class="flex flex-wrap items-center gap-2">
			<span class="text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
				Category:
			</span>
			<Button
				size="xs"
				color={data.selectedCategory === null ? 'blue' : 'alternative'}
				href={buildFilterUrl({ category: null, page: 1 })}
			>
				All
			</Button>
			{#each CHANGELOG_CATEGORIES as category (category)}
				<Button
					size="xs"
					color={data.selectedCategory === category ? 'blue' : 'alternative'}
					href={buildFilterUrl({ category, page: 1 })}
				>
					{CHANGELOG_CATEGORY_LABELS[category]}
				</Button>
			{/each}
		</div>

		{#if data.allowedAudiences.length > 1}
			<div class="flex flex-wrap items-center gap-2">
				<span
					class="text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400"
				>
					Audience:
				</span>
				<Button
					size="xs"
					color={data.selectedAudience === null ? 'purple' : 'alternative'}
					href={buildFilterUrl({ audience: null, page: 1 })}
				>
					All
				</Button>
				{#each data.allowedAudiences as audience (audience)}
					<Button
						size="xs"
						color={data.selectedAudience === audience ? 'purple' : 'alternative'}
						href={buildFilterUrl({ audience, page: 1 })}
					>
						{CHANGELOG_AUDIENCE_LABELS[audience]}
					</Button>
				{/each}
			</div>
		{/if}
	</div>

	{#if data.releases.length === 0}
		<div
			class="rounded-lg border border-gray-200 bg-white p-8 text-center text-sm text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
		>
			No changelog entries match the selected filters.
		</div>
	{:else}
		<div
			class="space-y-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-900"
		>
			{#each data.releases as release (release.version)}
				<ChangelogReleaseSection {release} repositoryUrl={data.repositoryUrl} anchorLinks />
			{/each}
		</div>
	{/if}

	{#if data.totalPages > 1}
		<div class="mt-6 flex items-center justify-between">
			<Button
				color="alternative"
				size="sm"
				disabled={data.page <= 1}
				href={data.page > 1 ? buildFilterUrl({ page: data.page - 1 }) : undefined}
			>
				Previous
			</Button>
			<span class="text-sm text-gray-600 dark:text-gray-300">
				Page {data.page} of {data.totalPages}
			</span>
			<Button
				color="alternative"
				size="sm"
				disabled={data.page >= data.totalPages}
				href={data.page < data.totalPages ? buildFilterUrl({ page: data.page + 1 }) : undefined}
			>
				Next
			</Button>
		</div>
	{/if}
</main>
