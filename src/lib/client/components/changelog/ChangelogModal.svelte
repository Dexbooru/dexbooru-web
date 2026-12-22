<script lang="ts">
	import { fetchChangelogReleases, markChangelogVersionSeen } from '#lib/client/api/changelog.ts';
	import { CHANGELOG_MODAL_NAME } from '#lib/client/constants/layout.ts';
	import { setStoredLastSeenChangelogVersion } from '#lib/client/helpers/changelogStorage.ts';
	import {
		getActiveModal,
		getAuthenticatedUser,
		getAuthenticatedUserPreferences,
		getChangelog,
	} from '#lib/client/helpers/context.ts';
	import type { TChangelogRelease } from '#lib/shared/types/changelog.ts';
	import Button from 'flowbite-svelte/Button.svelte';
	import Modal from 'flowbite-svelte/Modal.svelte';
	import Spinner from 'flowbite-svelte/Spinner.svelte';
	import ChangelogReleaseSection from './ChangelogReleaseSection.svelte';

	const activeModal = getActiveModal();
	const changelog = getChangelog();
	const user = getAuthenticatedUser();
	const userPreferences = getAuthenticatedUserPreferences();

	let olderReleases = $state<TChangelogRelease[]>([]);
	let loadingOlder = $state(false);
	let loadedOlder = $state(false);
	let olderError = $state('');

	const isOpen = $derived(
		$activeModal.isOpen && $activeModal.focusedModalName === CHANGELOG_MODAL_NAME,
	);

	const primaryReleases = $derived.by(() => {
		if ($changelog.hasUnread && $changelog.unseenReleases.length > 0) {
			return $changelog.unseenReleases;
		}
		return $changelog.latestRelease ? [$changelog.latestRelease] : [];
	});

	const unseenVersionSet = $derived(
		new Set($changelog.hasUnread ? $changelog.unseenReleases.map((r) => r.version) : []),
	);

	const displayedReleases = $derived.by(() => {
		if (!loadedOlder || olderReleases.length === 0) {
			return primaryReleases;
		}
		const seen = new Set(primaryReleases.map((r) => r.version));
		return [...primaryReleases, ...olderReleases.filter((r) => !seen.has(r.version))];
	});

	const acknowledgeChangelog = () => {
		const versionToMark = $changelog.currentVersion;
		if (!versionToMark) return;

		setStoredLastSeenChangelogVersion(versionToMark);

		if ($changelog.hasUnread) {
			changelog.update((current) => ({
				...current,
				hasUnread: false,
				unseenReleases: [],
				totalUnseenCount: 0,
			}));
		}

		if ($user) {
			userPreferences.update((prefs) => ({
				...prefs,
				lastSeenChangelogVersion: versionToMark,
			}));
			void markChangelogVersionSeen(versionToMark).catch(() => {
				// Best-effort persistence; local state already updated.
			});
		}
	};

	const closeAndAcknowledge = () => {
		acknowledgeChangelog();
		loadedOlder = false;
		olderReleases = [];
		olderError = '';
		if ($activeModal.focusedModalName === CHANGELOG_MODAL_NAME) {
			activeModal.set({ isOpen: false, focusedModalName: null });
		}
	};

	const loadOlderReleases = async () => {
		if (loadingOlder || loadedOlder) return;
		loadingOlder = true;
		olderError = '';
		try {
			const response = await fetchChangelogReleases({ page: 1, limit: 10 });
			olderReleases = response.releases;
			loadedOlder = true;
		} catch (error) {
			olderError = (error as Error).message || 'Could not load older releases.';
		} finally {
			loadingOlder = false;
		}
	};
</script>

<Modal
	id="changelog-modal"
	title="What's New in Dexbooru (v{$changelog.currentVersion})"
	open={isOpen}
	outsideclose
	size="lg"
	class="w-[calc(100vw-1.5rem)] max-w-2xl sm:w-full"
	onclose={closeAndAcknowledge}
>
	<div class="max-h-[65vh] space-y-5 overflow-y-auto pr-1">
		{#if displayedReleases.length === 0}
			<p class="text-sm text-gray-600 dark:text-gray-300">
				No changelog entries are available yet.
			</p>
		{:else}
			{#each displayedReleases as release (release.version)}
				<ChangelogReleaseSection
					{release}
					repositoryUrl={$changelog.repositoryUrl}
					isNew={unseenVersionSet.has(release.version)}
				/>
			{/each}
		{/if}

		{#if $changelog.totalUnseenCount > primaryReleases.length && !loadedOlder}
			<p class="text-xs text-gray-500 dark:text-gray-400">
				Showing the latest {primaryReleases.length} of {$changelog.totalUnseenCount} unseen releases.
			</p>
		{/if}

		{#if olderError}
			<p class="text-xs text-red-600 dark:text-red-400">{olderError}</p>
		{/if}
	</div>

	{#snippet footer()}
		<div class="flex w-full flex-wrap items-center justify-between gap-2">
			<div class="flex flex-wrap items-center gap-2">
				{#if !loadedOlder}
					<Button color="alternative" size="sm" disabled={loadingOlder} onclick={loadOlderReleases}>
						{#if loadingOlder}
							<Spinner size="4" class="mr-2" />
						{/if}
						Load older releases
					</Button>
				{/if}
				<Button color="light" size="sm" href="/changelog" onclick={closeAndAcknowledge}>
					View full changelog
				</Button>
			</div>
			<Button id="changelog-modal-acknowledge" color="blue" onclick={closeAndAcknowledge}>
				Got it
			</Button>
		</div>
	{/snippet}
</Modal>
