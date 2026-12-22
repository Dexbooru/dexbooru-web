<script lang="ts">
	import DefaultProfilePicture from '#lib/client/assets/default_profile_picture.webp';
	import { CHANGELOG_MODAL_NAME } from '#lib/client/constants/layout.ts';
	import {
		getActiveModal,
		getAuthenticatedUser,
		getChangelog,
	} from '#lib/client/helpers/context.ts';
	import { clearPostDraft } from '#lib/client/helpers/drafts.ts';
	import { notificationStore } from '#lib/client/notifications/notificationStore.ts';
	import { authenticateNotificationSession } from '#lib/client/api/notificationApi.ts';
	import { isOwnerRole } from '#lib/shared/helpers/auth/role.ts';
	import DropdownDivider from 'flowbite-svelte/DropdownDivider.svelte';
	import AngleDownOutline from 'flowbite-svelte-icons/AngleDownOutline.svelte';
	import Avatar from 'flowbite-svelte/Avatar.svelte';
	import Button from 'flowbite-svelte/Button.svelte';
	import Dropdown from 'flowbite-svelte/Dropdown.svelte';
	import DropdownItem from 'flowbite-svelte/DropdownItem.svelte';
	import NotificationBell from '../notifications/NotificationBell.svelte';
	import NotificationList from '../notifications/NotificationList.svelte';
	import { onMount, onDestroy } from 'svelte';

	let dropdownOpen: boolean = $state(false);

	const user = getAuthenticatedUser();
	const activeModal = getActiveModal();
	const changelog = getChangelog();

	const openChangelogModal = () => {
		dropdownOpen = false;
		activeModal.set({ isOpen: true, focusedModalName: CHANGELOG_MODAL_NAME });
	};

	const onImageError = (event: Event) => {
		const target = event.target as HTMLImageElement;
		target.src = DefaultProfilePicture;
	};

	onMount(async () => {
		try {
			await authenticateNotificationSession();
		} catch {
			// Auth to notifications service failed; continue without realtime
		}

		notificationStore.fetchInitialNotifications();
		notificationStore.connect();
	});

	onDestroy(() => {
		notificationStore.disconnect();
	});
</script>

<NotificationBell />
<NotificationList />

{#if $user}
	<a href="/profile/{$user.username}" class="md:hidden" aria-label="Your profile">
		<Avatar
			onerror={onImageError}
			src={$user.profilePictureUrl ?? DefaultProfilePicture}
			alt="profile of {$user.username}"
			class="hide-alt-text h-8 w-8"
		/>
	</a>
	<div role="group" class="relative hidden md:block" onmouseenter={() => (dropdownOpen = true)}>
		<Button
			id="navbar-profile-picture"
			class="flex space-x-4 bg-transparent !p-1 text-gray-900 hover:bg-gray-100 focus:ring-0 dark:bg-slate-700 dark:text-white dark:hover:bg-gray-700"
		>
			<Avatar
				onerror={onImageError}
				src={$user.profilePictureUrl ?? DefaultProfilePicture}
				alt="profile of {$user.username}"
				class="hide-alt-text mr-2"
			/>
			{$user.username}
			<AngleDownOutline size="sm" class="!mr-2" />
		</Button>

		<Dropdown simple bind:isOpen={dropdownOpen} class="w-44 list-none bg-white dark:bg-gray-700">
			<DropdownItem href="/profile/{$user?.username}" class="text-gray-900 dark:text-white">
				Your Profile
			</DropdownItem>
			<DropdownItem href="/posts/uploaded" class="text-gray-900 dark:text-white">
				Your Posts
			</DropdownItem>
			<DropdownItem href="/collections/created" class="text-gray-900 dark:text-white">
				Your Collections
			</DropdownItem>
			<DropdownItem href="/comments/created" class="text-gray-900 dark:text-white">
				Your Comments
			</DropdownItem>
			<DropdownItem href="/friends" class="text-gray-900 dark:text-white">
				Your Friends
			</DropdownItem>
			<DropdownItem href="/posts/liked" class="text-gray-900 dark:text-white">
				Liked Posts
			</DropdownItem>
			<DropdownItem href="/profile/settings" class="text-gray-900 dark:text-white">
				Settings
			</DropdownItem>
			<DropdownItem
				id="profile-dropdown-changelog"
				onclick={openChangelogModal}
				class="flex items-center justify-between text-gray-900 dark:text-white"
			>
				<span>What's New</span>
				{#if $changelog.hasUnread}
					<span
						class="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400"
						aria-label="Unread changelog updates"
					></span>
				{/if}
			</DropdownItem>
			{#if $user && isOwnerRole($user.role)}
				<DropdownItem href="/admin/instance-configuration" class="text-gray-900 dark:text-white">
					Instance Configuration
				</DropdownItem>
			{/if}
			<DropdownDivider />
			<DropdownItem
				href="/profile/logout"
				rel="external"
				data-sveltekit-reload
				data-sveltekit-preload-data="false"
				class="text-gray-900 dark:text-white"
				onclick={clearPostDraft}
			>
				Sign out
			</DropdownItem>
		</Dropdown>
	</div>
{/if}
