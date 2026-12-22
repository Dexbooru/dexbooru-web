<script lang="ts">
	import { page } from '$app/state';
	import LabelContainer from '#lib/client/components/labels/LabelContainer.svelte';
	import { ORDER_BY_TRANSLATION_MAP } from '#lib/client/constants/posts.ts';
	import OrderedListOutline from 'flowbite-svelte-icons/OrderedListOutline.svelte';
	import PalleteSolid from 'flowbite-svelte-icons/PaletteSolid.svelte';
	import TagSolid from 'flowbite-svelte-icons/TagSolid.svelte';
	import Sidebar from 'flowbite-svelte/Sidebar.svelte';
	import SidebarDropdownWrapper from 'flowbite-svelte/SidebarDropdownWrapper.svelte';
	import SidebarGroup from 'flowbite-svelte/SidebarGroup.svelte';
	import SidebarItem from 'flowbite-svelte/SidebarItem.svelte';
	import SidebarWrapper from 'flowbite-svelte/SidebarWrapper.svelte';
	import HiddenPostAlert from './HiddenPostAlert.svelte';

	type Props = {
		uniqueTags?: string[];
		uniqueArtists?: string[];
	};

	let { uniqueTags = [], uniqueArtists = [] }: Props = $props();

	const postsBaseUrl = $derived(page.url.origin + page.url.pathname);
</script>

<Sidebar position="static" alwaysOpen class="!block">
	<SidebarWrapper>
		<SidebarGroup>
			<SidebarDropdownWrapper isOpen={true} params={{ duration: 0 }} label="Order by">
				{#snippet icon()}
					<OrderedListOutline
						class="h-5 w-5 text-gray-500 transition duration-75 group-hover:text-gray-900 dark:text-gray-400 dark:group-hover:text-white"
					/>
				{/snippet}
				{#each Object.entries(ORDER_BY_TRANSLATION_MAP) as [column, orderOptions] (column)}
					{#each orderOptions as { label, isActive, getHref } (label)}
						<SidebarItem
							href={getHref(postsBaseUrl)}
							{label}
							active={isActive(page.data.orderBy ?? 'createdAt', page.data.ascending ?? false)}
						/>
					{/each}
				{/each}
			</SidebarDropdownWrapper>
			<SidebarDropdownWrapper
				isOpen={uniqueTags.length > 0}
				params={{ duration: 0 }}
				label="All Tags"
			>
				{#snippet icon()}
					<TagSolid
						class="h-5 w-5 text-gray-500 transition duration-75 group-hover:text-gray-900 dark:text-gray-400 dark:group-hover:text-white"
					/>
				{/snippet}
				<LabelContainer labelType="tag" labelsAreLarge labels={uniqueTags} />
			</SidebarDropdownWrapper>
			<SidebarDropdownWrapper
				isOpen={uniqueArtists.length > 0}
				params={{ duration: 0 }}
				label="All Artists"
			>
				{#snippet icon()}
					<PalleteSolid
						class="h-5 w-5 text-gray-500 transition duration-75 group-hover:text-gray-900 dark:text-gray-400 dark:group-hover:text-white"
					/>
				{/snippet}
				<LabelContainer
					labelType="artist"
					labelsAreLarge
					labelColor="green"
					labels={uniqueArtists}
				/>
			</SidebarDropdownWrapper>
		</SidebarGroup>

		<HiddenPostAlert />
	</SidebarWrapper>
</Sidebar>
