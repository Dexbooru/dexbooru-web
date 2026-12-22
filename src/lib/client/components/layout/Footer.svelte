<script lang="ts">
	import { CHANGELOG_MODAL_NAME } from '#lib/client/constants/layout.ts';
	import { getActiveModal, getChangelog } from '#lib/client/helpers/context.ts';
	import Footer from 'flowbite-svelte/Footer.svelte';
	import FooterCopyright from 'flowbite-svelte/FooterCopyright.svelte';
	import FooterLinkGroup from 'flowbite-svelte/FooterLinkGroup.svelte';
	import FooterIcon from 'flowbite-svelte/FooterIcon.svelte';
	import GithubSolid from 'flowbite-svelte-icons/GithubSolid.svelte';

	const currentDate = new Date(Date.now());
	const currentYear = currentDate.getFullYear();

	const activeModal = getActiveModal();
	const changelog = getChangelog();

	const openChangelogModal = () => {
		activeModal.set({ isOpen: true, focusedModalName: CHANGELOG_MODAL_NAME });
	};
</script>

<Footer
	id="app-footer"
	class="fixed bottom-0 z-50 flex h-14 w-full justify-center space-x-5 rounded-none bg-white dark:bg-gray-900"
>
	<FooterLinkGroup
		class="mt-3 flex flex-wrap items-center space-x-3 text-sm text-gray-500 sm:mt-0 dark:text-gray-400"
	>
		<FooterCopyright id="footer-copyright" href="/" by="Dexbooru" year={currentYear} />

		<button
			type="button"
			id="footer-version-button"
			onclick={openChangelogModal}
			class="relative inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs font-medium text-gray-700 transition hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
			title="View What's New"
		>
			v{$changelog.currentVersion}
			{#if $changelog.hasUnread}
				<span
					class="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400"
					aria-label="Unread changelog updates"
				></span>
			{/if}
		</button>

		<FooterIcon href="https://github.com/Dexbooru/dexbooru-web" target="_blank">
			<GithubSolid />
		</FooterIcon>
	</FooterLinkGroup>
</Footer>
