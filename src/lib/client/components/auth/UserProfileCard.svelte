<script lang="ts">
	import type { LinkedUserAccount } from '#generated/prisma/browser.ts';
	import { addFriend, deleteFriend } from '#lib/client/api/friends.ts';
	import DefaultProfilePicture from '#lib/client/assets/default_profile_picture.webp';
	import {
		REPORT_USER_LIST_MODAL_NAME,
		REPORT_USER_MODAL_NAME,
	} from '#lib/client/constants/layout.ts';
	import { FAILURE_TOAST_OPTIONS, SUCCESS_TOAST_OPTIONS } from '#lib/client/constants/toasts.ts';
	import { getActiveModal, getAuthenticatedUser } from '#lib/client/helpers/context.ts';
	import { isModerationRole } from '#lib/shared/helpers/auth/role.ts';
	import { formatDate } from '#lib/shared/helpers/dates.ts';
	import type { TFriendStatus } from '#lib/shared/types/friends.ts';
	import type { TUserStatistics, TVisibleUserProfile } from '#lib/shared/types/users.ts';
	import { toast } from '@zerodevx/svelte-toast';
	import Alert from 'flowbite-svelte/Alert.svelte';
	import Avatar from 'flowbite-svelte/Avatar.svelte';
	import Button from 'flowbite-svelte/Button.svelte';
	import Card from 'flowbite-svelte/Card.svelte';
	import ExclamationCircleSolid from 'flowbite-svelte-icons/ExclamationCircleSolid.svelte';
	import CopyToClipboardButton from '../reusable/CopyToClipboardButton.svelte';
	import OauthIcon from './OauthIcon.svelte';

	type Props = {
		targetUser: TVisibleUserProfile;
		friendStatus: TFriendStatus;
		userStatistics: TUserStatistics;
		linkedAccounts: LinkedUserAccount[];
	};

	let { targetUser, friendStatus = $bindable(), userStatistics, linkedAccounts }: Props = $props();

	let addFriendLoading = $state(false);
	let deleteFriendLoading = $state(false);

	const user = getAuthenticatedUser();
	const activeModal = getActiveModal();

	const handleAddFriend = async () => {
		if (!$user || $user.id === targetUser.id) return;

		addFriendLoading = true;
		const response = await addFriend(targetUser.username);
		addFriendLoading = false;

		if (response.ok) {
			toast.push('A friend request was sent to this user!', SUCCESS_TOAST_OPTIONS);
			friendStatus = 'request-pending';
		} else {
			toast.push(
				'An error occured while trying to send a friend request to this user',
				FAILURE_TOAST_OPTIONS,
			);
		}
	};

	const handleDeleteFriend = async () => {
		if (!$user || $user.id === targetUser.id) return;

		deleteFriendLoading = true;
		const response = await deleteFriend(targetUser.username);
		deleteFriendLoading = false;

		if (response.ok) {
			toast.push(`You have successfully unfriended ${targetUser.username}!`, SUCCESS_TOAST_OPTIONS);
			friendStatus = 'not-friends';
		} else {
			toast.push('An error occured while trying to unfriend this user!', FAILURE_TOAST_OPTIONS);
		}
	};

	const onImageError = (event: Event) => {
		const target = event.target as HTMLImageElement;
		target.src = DefaultProfilePicture;
	};
</script>

<Card class="w-full max-w-[34rem] p-5 sm:p-8">
	{#if targetUser.moderationStatus === 'FLAGGED'}
		<Alert color="red" class="mb-4">
			<div class="flex items-center gap-2">
				<ExclamationCircleSolid class="h-5 w-5" />
				<span class="font-medium">This account has been flagged by the moderation team.</span>
			</div>
		</Alert>
	{/if}
	<div class="flex flex-col items-center pb-4">
		<Avatar size="lg" src={targetUser.profilePictureUrl} onerror={onImageError} />
		<h5 class="mb-1 text-xl font-medium text-gray-900 dark:text-white">
			{targetUser.username}
		</h5>

		<span
			class="inline-flex max-w-full items-center gap-1 text-sm text-gray-500 dark:text-gray-400"
		>
			Account id:
			<strong class="break-all">{targetUser.id}</strong>
			<CopyToClipboardButton
				value={targetUser.id}
				label="Copy account id"
				successMessage="Account id copied"
			/>
		</span>
		<span class="text-sm text-gray-500 dark:text-gray-400">
			Account creation date:
			<strong>{formatDate(new Date(targetUser.createdAt))}</strong>
		</span>
		{#if $user && $user.id === targetUser.id}
			<span class="text-sm text-gray-500 dark:text-gray-400">
				Account last updated at date:
				<strong>{targetUser.updatedAt ? formatDate(new Date(targetUser.updatedAt)) : ''}</strong>
			</span>
			<span class="text-sm text-gray-500 dark:text-gray-400">
				Account email:
				<strong>{targetUser.email?.toLocaleLowerCase() ?? ''}</strong>
			</span>
		{/if}
		<hr class="my-2 h-px border-0 bg-gray-300 dark:bg-gray-600" />

		<span class="text-sm text-gray-500 dark:text-gray-400">
			Total posts:
			<strong>{userStatistics.totalPosts}</strong>
		</span>
		<span class="text-sm text-gray-500 dark:text-gray-400">
			Total views on all posts:
			<strong>{userStatistics.totalViews}</strong>
		</span>
		<span class="text-sm text-gray-500 dark:text-gray-400">
			Average views on all posts:
			<strong>{userStatistics.averageViews}</strong>
		</span>
		<span class="text-sm text-gray-500 dark:text-gray-400">
			Total likes on all posts:
			<strong>{userStatistics.totalLikes}</strong>
		</span>
		<span class="text-sm text-gray-500 dark:text-gray-400">
			Average likes on all posts:
			<strong>{userStatistics.averageViews}</strong>
		</span>

		<div class="mt-5 flex flex-col space-y-3">
			{#if $user && $user.id !== targetUser.id}
				<Button
					color="yellow"
					onclick={() =>
						activeModal.set({
							isOpen: true,
							focusedModalName: REPORT_USER_MODAL_NAME,
							modalData: { user: targetUser },
						})}
				>
					Report user
				</Button>
			{/if}

			{#if $user && isModerationRole($user.role)}
				<Button
					onclick={() => {
						activeModal.set({
							isOpen: true,
							focusedModalName: REPORT_USER_LIST_MODAL_NAME,
							modalData: { user: targetUser },
						});
					}}
					color="red"
				>
					<span>Show reports</span>
				</Button>
			{/if}

			{#if $user}
				{#if $user.id !== targetUser.id}
					{#if friendStatus === 'not-friends'}
						<Button disabled={addFriendLoading} onclick={handleAddFriend}>Add friend</Button>
					{:else if friendStatus === 'request-pending'}
						<Button disabled>Friend request pending</Button>
					{:else if friendStatus === 'are-friends'}
						<Button disabled={deleteFriendLoading} href="/chat/{targetUser.username}">
							Chat with them
						</Button>
						<Button disabled={deleteFriendLoading} onclick={handleDeleteFriend}>Unfriend</Button>
					{/if}

					<Button href="/posts/uploaded/{targetUser.username}" color="blue">
						View uploaded posts
					</Button>
					<Button href="/collections/user/{targetUser.username}" color="blue">
						View created collections
					</Button>
				{:else}
					<Button href="/posts/liked" color="red">Liked posts</Button>
					<Button href="/posts/uploaded" color="blue">Uploaded posts</Button>
					<Button href="/collections/created" color="blue">Created collections</Button>
				{/if}
			{/if}
		</div>

		{#if linkedAccounts.length > 0}
			<div class="mt-3 flex flex-col space-y-3">
				<p class="text-gray-500 dark:text-gray-400">Connected social media platforms:</p>
				<div class="flex flex-col space-y-4">
					{#each linkedAccounts as linkedAccount (linkedAccount.id)}
						<OauthIcon {linkedAccount} />
					{/each}
				</div>
			</div>
		{/if}
	</div>
</Card>
