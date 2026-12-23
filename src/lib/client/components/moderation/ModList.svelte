<script lang="ts">
	import { UserRole } from '#generated/prisma/browser.ts';
	import { PROMOTE_USER_MODAL_NAME } from '#lib/client/constants/layout.ts';
	import {
		getActiveModal,
		getAuthenticatedUser,
		getModerationPaginationData,
	} from '#lib/client/helpers/context.ts';
	import {
		MODERATION_MOD_LIST_ITEM_ESTIMATED_HEIGHT,
		MODERATION_MOD_LIST_MIN_ITEMS_TO_VIRTUALIZE,
		MODERATION_VIRTUAL_LIST_HEIGHT,
	} from '#lib/client/helpers/moderation.ts';
	import { formatNumberWithCommas } from '#lib/client/helpers/posts.ts';
	import { formatDate } from '#lib/shared/helpers/dates.ts';
	import { capitalize } from '#lib/shared/helpers/util.ts';
	import type { TModeratorUser } from '#lib/shared/types/users.ts';
	import Avatar from 'flowbite-svelte/Avatar.svelte';
	import Button from 'flowbite-svelte/Button.svelte';
	import Select from 'flowbite-svelte/Select.svelte';
	import { onMount } from 'svelte';
	import Searchbar from '../reusable/Searchbar.svelte';
	import VirtualizedList from '../reusable/VirtualizedList.svelte';

	type Props = {
		containerId: string;
	};

	let { containerId }: Props = $props();

	let moderators = $state<TModeratorUser[]>([]);
	let filterRole = $state<UserRole | ''>('');
	let sortingCriteria = $state<'username' | 'promotionDate' | ''>('');

	const activeModal = getActiveModal();
	const moderationData = getModerationPaginationData();
	const user = getAuthenticatedUser();

	const setSelectInitialValues = () => {
		const roleSelector = document.getElementById(
			'moderation-list-role-selector',
		) as HTMLSelectElement;
		const sortingSelector = document.getElementById(
			'moderation-list-sorting-selector',
		) as HTMLSelectElement;

		if (roleSelector) {
			roleSelector.childNodes.item(0).textContent = 'Filter by role';
		}

		if (sortingSelector) {
			sortingSelector.childNodes.item(0).textContent = 'Sort by';
		}
	};

	const resetFilters = () => {
		filterRole = '';
		sortingCriteria = '';
		setSelectInitialValues();

		moderators = $moderationData?.moderators ?? [];
	};

	const handleRoleChange = (event: Event) => {
		const target = event.target as HTMLSelectElement;
		const filterByRole = target.value;

		moderators = ($moderationData?.moderators ?? []).filter(
			(moderator) => moderator.role === filterByRole,
		);
	};

	const handleSortingCriteriaChange = (event: Event) => {
		const target = event.target as HTMLSelectElement;
		const sortingBy = target.value;

		if (sortingBy === 'username') {
			moderators = moderators.sort((a, b) => a.username.localeCompare(b.username));
		} else {
			moderators = moderators.sort((a, b) => {
				if (a.superRolePromotionAt === null) return 1;
				if (b.superRolePromotionAt === null) return -1;

				return a.superRolePromotionAt.getTime() - b.superRolePromotionAt.getTime();
			});
		}
	};

	const handleQueryChange = (query: string) => {
		const processedQuery = query.trim().toLocaleLowerCase();
		if (processedQuery.length === 0) {
			moderators = $moderationData?.moderators ?? [];
			return;
		}

		moderators = moderators.filter((moderator) => {
			const username = moderator.username.toLocaleLowerCase();
			const id = moderator.id.toLocaleLowerCase();
			const role = moderator.role.toLocaleLowerCase();

			return (
				username.includes(processedQuery) ||
				id.includes(processedQuery) ||
				role.includes(processedQuery)
			);
		});
	};

	const moderationDataUnsubscribe = moderationData.subscribe((data) => {
		if (data) {
			const moderatorListSearchbar = document.getElementById(
				'moderator-list-searchbar',
			) as HTMLInputElement;
			if (moderatorListSearchbar) {
				moderatorListSearchbar.value = '';
			}

			resetFilters();

			const owner = data.moderators.find((moderator) => moderator.role === 'OWNER');
			moderators = owner
				? [owner].concat(data.moderators.filter((moderator) => moderator.role !== 'OWNER'))
				: data.moderators;
		}
	});

	onMount(() => {
		setSelectInitialValues();

		return () => {
			moderationDataUnsubscribe();
		};
	});
</script>

{#if $moderationData}
	<section id={containerId}>
		<div class="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<h2 class="text-lg font-semibold text-gray-800 dark:text-gray-200">
				{formatNumberWithCommas(moderators.length)} moderators
				{#if filterRole !== '' || sortingCriteria !== ''}
					-
					{#if filterRole !== ''}
						{capitalize(filterRole)} role
					{/if}
					{#if filterRole !== '' && sortingCriteria !== ''}
						,
					{/if}
					{#if sortingCriteria !== ''}
						Sorted by {sortingCriteria === 'username' ? 'username' : 'promotion date'}
					{/if}
				{/if}
			</h2>
			{#if $user && $user.role === 'OWNER'}
				<Button
					class="w-full sm:w-auto"
					onclick={() =>
						activeModal.set({ isOpen: true, focusedModalName: PROMOTE_USER_MODAL_NAME })}
					color="green"
				>
					Update user roles
				</Button>
			{/if}
		</div>

		<div class="mb-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
			<Searchbar
				queryChangeHandler={handleQueryChange}
				width="100%"
				customClass="!mr-0 sm:!w-[35%]"
				inputElementId="moderator-list-searchbar"
				placeholder="Search a moderator by id, username or role"
			/>
			<Select
				id="moderation-list-role-selector"
				class="w-full sm:ml-0 sm:w-44"
				onchange={handleRoleChange}
				bind:value={filterRole}
				items={[
					{ name: capitalize(UserRole.OWNER), value: UserRole.OWNER },
					{ name: capitalize(UserRole.MODERATOR), value: UserRole.MODERATOR },
				]}
			/>
			<Select
				id="moderation-list-sorting-selector"
				class="w-full sm:ml-0 sm:w-48"
				onchange={handleSortingCriteriaChange}
				bind:value={sortingCriteria}
				items={[
					{ name: 'Username', value: 'username' },
					{ name: 'Promotion Date', value: 'promotionDate' },
				]}
			/>
			<Button class="w-full sm:w-auto" onclick={resetFilters}>Reset list</Button>
		</div>

		{#if moderators.length > 0}
			<div
				class="divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200 bg-white text-gray-500 dark:divide-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400"
			>
				<VirtualizedList
					data={moderators}
					listHeight={MODERATION_VIRTUAL_LIST_HEIGHT}
					defaultEstimatedItemHeight={MODERATION_MOD_LIST_ITEM_ESTIMATED_HEIGHT}
					minItemsToVirtualize={MODERATION_MOD_LIST_MIN_ITEMS_TO_VIRTUALIZE}
					viewportLabel="Moderators"
				>
					{#snippet children(moderator)}
						<div
							class="flex w-full flex-col gap-3 px-4 py-3 text-base font-semibold hover:bg-gray-100 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-gray-700"
						>
							<div class="flex items-start gap-3">
								<Avatar
									src={moderator.profilePictureUrl}
									size="sm"
									alt={`${moderator.username}'s profile picture`}
								/>
								<div class="min-w-0">
									<p>{moderator.username}</p>
									<p class="text-sm break-all text-gray-500 dark:text-gray-400">
										ID: {moderator.id}
									</p>
									<p class="text-sm text-gray-500 dark:text-gray-400">
										Role: {capitalize(moderator.role)}
									</p>
									{#if moderator.superRolePromotionAt !== null}
										<p class="text-sm text-gray-500 dark:text-gray-400">
											Promoted At: {formatDate(new Date(moderator.superRolePromotionAt))}
										</p>
									{/if}
								</div>
							</div>
							<a class="w-full sm:w-auto" href={`/profile/${moderator.username}`}>
								<Button class="w-full sm:w-auto" color="blue" size="sm">View Profile</Button>
							</a>
						</div>
					{/snippet}
				</VirtualizedList>
			</div>
		{:else}
			<p class="p-2 text-center text-gray-500 dark:text-gray-400">No moderators found</p>
		{/if}
	</section>
{/if}
