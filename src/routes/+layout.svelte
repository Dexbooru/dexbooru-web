<script lang="ts">
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import DeleteCollectionConfirmationModal from '#lib/client/components/collections/card/DeleteCollectionConfirmationModal.svelte';
	import EditCollectionModal from '#lib/client/components/collections/card/EditCollectionModal.svelte';
	import CollectionsPostUpdateModal from '#lib/client/components/collections/CollectionPostUpdateModal.svelte';
	import ChangelogModal from '#lib/client/components/changelog/ChangelogModal.svelte';
	import DeleteCommentConfirmationModal from '#lib/client/components/comments/DeleteCommentConfirmationModal.svelte';
	import EditCommentModal from '#lib/client/components/comments/EditCommentModal.svelte';
	import ImagePreviewModal from '#lib/client/components/images/ImagePreviewModal.svelte';
	import LabelMetadataModal from '#lib/client/components/labels/LabelMetadataModal.svelte';
	import EmailVerificationBanner from '#lib/client/components/auth/EmailVerificationBanner.svelte';
	import Footer from '#lib/client/components/layout/Footer.svelte';
	import Navbar from '#lib/client/components/layout/Navbar.svelte';
	import ScrollToTopButton from '#lib/client/components/layout/ScrollToTopButton.svelte';
	import PromoteModModal from '#lib/client/components/moderation/PromoteModModal.svelte';
	import ReportListModal from '#lib/client/components/moderation/ReportListModal.svelte';
	import ReportModal from '#lib/client/components/moderation/ReportModal.svelte';
	import DeletePostConfirmationModal from '#lib/client/components/posts/card/DeletePostConfirmationModal.svelte';
	import EditPostModal from '#lib/client/components/posts/card/EditPostModal.svelte';
	import HiddenPostModal from '#lib/client/components/posts/container/HiddenPostModal.svelte';
	import GlobalSearchModal from '#lib/client/components/search/GlobalSearchModal.svelte';
	import { CHANGELOG_MODAL_NAME } from '#lib/client/constants/layout.ts';
	import { SUCCESS_TOAST_OPTIONS, TOAST_DEFAULT_OPTIONS } from '#lib/client/constants/toasts.ts';
	import { getStoredLastSeenChangelogVersion } from '#lib/client/helpers/changelogStorage.ts';
	import {
		getActiveModal,
		getApplicationConfiguration,
		getChangelog,
		initLayoutContexts,
	} from '#lib/client/helpers/context.ts';
	import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
	import { compareSemver } from '#lib/shared/helpers/semver.ts';
	import { setAuthenticatedUserForFetch } from '#lib/client/stores/authenticatedUserForFetch.ts';
	import '#lib/client/fetchWrapper.ts';
	import {
		destroyDocumentEventListeners,
		registerDocumentEventListeners,
	} from '#lib/client/helpers/dom.ts';
	import { toast } from '@zerodevx/svelte-toast';
	import { SvelteToast } from '@zerodevx/svelte-toast';
	import NProgress from 'nprogress';
	import 'nprogress/nprogress.css';
	import { onDestroy, onMount } from 'svelte';
	import '../app.css';
	import type { LayoutData } from './$types';

	NProgress.configure({ showSpinner: false });

	type Props = {
		data: LayoutData;
		children?: import('svelte').Snippet;
	};

	let { data, children }: Props = $props();

	const buildChangelogSyncKey = (layoutData: LayoutData) =>
		`${layoutData.user.id}:${layoutData.changelog.currentVersion}:${layoutData.changelog.hasUnread}:${layoutData.userPreferences.lastSeenChangelogVersion ?? ''}`;

	// svelte-ignore state_referenced_locally
	initLayoutContexts(data);
	const applicationConfiguration = getApplicationConfiguration();
	const activeModal = getActiveModal();
	const changelog = getChangelog();

	const CHANGELOG_AUTO_OPEN_EXCLUDED_PATHS = [
		'/login',
		'/register',
		'/forgot-password',
		'/recover-account',
		'/profile/logout',
		'/changelog',
	];

	// svelte-ignore state_referenced_locally
	let lastSyncedChangelogKey = buildChangelogSyncKey(data);
	let evaluatedAutoOpenKey = '';

	$effect(() => {
		setAuthenticatedUserForFetch(data.user);
	});

	$effect(() => {
		const syncKey = buildChangelogSyncKey(data);
		if (syncKey !== lastSyncedChangelogKey) {
			lastSyncedChangelogKey = syncKey;
			changelog.set(data.changelog);
		}
	});

	$effect(() => {
		if (typeof window === 'undefined') return;

		const pathname = page.url.pathname;
		const isExcludedPath = CHANGELOG_AUTO_OPEN_EXCLUDED_PATHS.some(
			(excluded) => pathname === excluded || pathname.startsWith(`${excluded}/`),
		);
		if (isExcludedPath) return;

		const evalKey = `${data.user.id}:${data.changelog.currentVersion}`;
		if (evaluatedAutoOpenKey === evalKey) return;
		evaluatedAutoOpenKey = evalKey;

		const isAuthenticated = data.user.id !== NULLABLE_USER.id;
		const config = $applicationConfiguration;

		if (isAuthenticated) {
			if (
				$changelog.hasUnread &&
				$changelog.unseenReleases.length > 0 &&
				config.autoOpenChangelogModalForUsers &&
				!$activeModal.isOpen
			) {
				activeModal.set({ isOpen: true, focusedModalName: CHANGELOG_MODAL_NAME });
			}
			return;
		}

		const latestGuestVersion = data.changelog.latestRelease?.version ?? null;
		if (!latestGuestVersion) return;

		const storedVersion = getStoredLastSeenChangelogVersion();
		const guestHasUnread = !storedVersion || compareSemver(latestGuestVersion, storedVersion) > 0;
		if (!guestHasUnread) return;

		changelog.update((current) => ({
			...current,
			hasUnread: true,
			totalUnseenCount: current.latestRelease ? 1 : 0,
			unseenReleases: current.latestRelease ? [current.latestRelease] : [],
		}));

		if (config.autoOpenChangelogModalForGuests && !$activeModal.isOpen) {
			activeModal.set({ isOpen: true, focusedModalName: CHANGELOG_MODAL_NAME });
		}
	});

	let applicationConfigurationSource: EventSource | null = null;

	onMount(() => {
		registerDocumentEventListeners(data.user, data.userPreferences, getActiveModal());
		applicationConfigurationSource = new EventSource('/api/events/application-configuration');
		applicationConfigurationSource.onmessage = (event) => {
			const configuration = JSON.parse(event.data) as LayoutData['applicationConfiguration'];
			applicationConfiguration.set({
				...configuration,
				createdAt: new Date(configuration.createdAt),
				updatedAt: new Date(configuration.updatedAt),
			});
		};

		return () => {
			destroyDocumentEventListeners(data.user, data.userPreferences, getActiveModal());
			applicationConfigurationSource?.close();
			applicationConfigurationSource = null;
		};
	});

	onDestroy(() => {
		applicationConfigurationSource?.close();
		applicationConfigurationSource = null;
	});

	$effect(() => {
		if (page.url.searchParams.get('emailVerified') === 'true') {
			const isActuallyVerified = data.user.emailVerified === true;
			if (isActuallyVerified) {
				toast.push('Email verified successfully!', SUCCESS_TOAST_OPTIONS);
			}
			const url = new URL(page.url.href);
			url.searchParams.delete('emailVerified');
			goto(url.pathname + url.search, { replace: true });
		}
	});

	beforeNavigate(({ shallow, type }) => {
		if (shallow && type === 'goto') return;

		NProgress.start();
	});

	afterNavigate(({ shallow, type }) => {
		if (shallow && type === 'goto') return;

		NProgress.done();
	});
</script>

<svelte:head>
	<meta property="og:site_name" content="Dexbooru" />
	<meta property="og:type" content="website" />
	<meta property="og:url" content={page.url.href} />
	<meta property="og:locale" content="en_US" />
</svelte:head>

<div class="flex min-h-screen flex-col">
	<!--- Main application layout -->
	<Navbar />
	<EmailVerificationBanner emailVerified={data.user.emailVerified ?? false} userId={data.user.id} />
	<div class="grow">
		{@render children?.()}
	</div>
	{#if page.route.id === '/'}
		<Footer />
	{/if}
</div>

<ScrollToTopButton />

<!-- Reusable app toast -->
<SvelteToast options={TOAST_DEFAULT_OPTIONS} />

<!-- Modals -->
<GlobalSearchModal />
<HiddenPostModal />
<ReportModal reportType="user" />
<ReportModal reportType="post" />
<ReportModal reportType="collection" />
<ReportListModal reportType="userReports" />
<ReportListModal reportType="postCollectionReports" />
<ReportListModal reportType="postReports" />
<EditCommentModal />
<DeleteCommentConfirmationModal />
<EditPostModal />
<DeletePostConfirmationModal />
<ImagePreviewModal />
<CollectionsPostUpdateModal />
<EditCollectionModal />
<DeleteCollectionConfirmationModal />
<LabelMetadataModal />
<PromoteModModal />
<ChangelogModal />
