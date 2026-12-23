<script lang="ts">
	import { page } from '$app/state';
	import ApplicationLogo from '#lib/client/assets/app_logo.webp';
	import DefaultProfilePicture from '#lib/client/assets/default_profile_picture.webp';
	import CommentPageSidebar from '#lib/client/components/comments/CommentPageSidebar.svelte';
	import MobileFiltersDrawer from '#lib/client/components/layout/MobileFiltersDrawer.svelte';
	import { generateCommentWrapperMetatags } from '#lib/client/helpers/comments.ts';
	import { getCommentPaginationData } from '#lib/client/helpers/context.ts';
	import { groupBy } from '#lib/shared/helpers/util.ts';
	import type { TCommentOrderByColumn, TGeneralComment } from '#lib/shared/types/comments.ts';
	import Group from 'flowbite-svelte/Group.svelte';
	import GroupItem from 'flowbite-svelte/GroupItem.svelte';
	import ListPlaceholder from 'flowbite-svelte/ListPlaceholder.svelte';
	import { convert as parseHtmlString } from 'html-to-text';
	import { onMount } from 'svelte';
	import CommentPaginator from './CommentPaginator.svelte';

	const paginationData = getCommentPaginationData();

	const groupByCommentDate = (currentComment: TGeneralComment, _: number) => {
		const createdAt = currentComment.createdAt;
		return `${createdAt.getFullYear()}-${createdAt.getMonth() + 1}-${createdAt.getDate()}`;
	};

	const getParsedCommentInfo = (comment: TGeneralComment) => {
		const parsedContent = parseHtmlString(comment.content);
		let parsedTitle: string;

		const authorHeading = page.url.pathname.includes('/comments/created')
			? 'You'
			: (comment.author?.username ?? 'deleted user');

		if (comment.parentComment) {
			parsedTitle = `
            <span class="font-bold text-blue-600">${authorHeading}</span> 
            replied to 
            <span class="font-bold text-green-600">${comment.parentComment.author?.username ?? 'deleted user'}</span>'s comment on 
            <a href="/posts/${comment.postId}" class="text-indigo-500 underline hover:text-indigo-700">this post</a>
        `;
		} else {
			parsedTitle = `
            <span class="font-bold text-blue-600">${authorHeading}</span> 
            commented on 
            <a href="/posts/${comment.postId}" class="text-indigo-500 underline hover:text-indigo-700">this post</a>
        `;
		}

		return {
			parsedContent,
			parsedTitle,
		};
	};

	let commentDateGroups = $derived(groupBy(page.data.comments ?? [], groupByCommentDate));
	let titleData = $derived(
		generateCommentWrapperMetatags(
			page.data.comments ?? [],
			(page.data.orderBy as TCommentOrderByColumn) ?? 'createdAt',
			page.data.pageNumber ?? 0,
			page.data.ascending ?? false,
		),
	);

	const paginationDataUnsubscribe = paginationData.subscribe((data) => {
		if (!data) return;

		const images = Array.from(document.querySelectorAll('img')) as HTMLImageElement[];
		images.forEach((image) => {
			if (image.alt.includes('profile of')) {
				image.onerror = () => {
					image.src = DefaultProfilePicture;
				};
			}
		});
	});

	onMount(() => {
		return () => {
			paginationDataUnsubscribe();
		};
	});
</script>

<svelte:head>
	<title>{titleData.title}</title>
	<meta property="og:title" content={titleData.title} />
	<meta property="og:description" content={titleData.description} />
	<meta property="og:image" content={ApplicationLogo} />
</svelte:head>

<main id="comment-container" class="mt-5">
	<div id="comment-container-sidebar">
		<CommentPageSidebar />
	</div>
	<div id="comment-container-body" class="mb-5 space-y-4">
		{#if $paginationData}
			{#if page.data.comments?.length === 0}
				<h1 class="mt-5 p-4 text-center text-xl text-black dark:text-white">
					No comments found on page {(page.data.pageNumber ?? 0) + 1}
				</h1>
			{:else}
				<h1 class="m-4 text-xl break-words sm:text-3xl dark:text-white">{titleData.title}</h1>
				<MobileFiltersDrawer>
					<CommentPageSidebar />
				</MobileFiltersDrawer>
				<CommentPaginator />
				{#each Object.entries(commentDateGroups) as [date, comments] (date)}
					<Group
						divClass="p-4 mb-4 bg-gray-50 dark:bg-gray-800 comment-date-group space-y-4 border-none"
						date={`Comments made on: ${date}`}
					>
						<GroupItem
							timelines={comments.map((comment) => {
								const { parsedContent, parsedTitle } = getParsedCommentInfo(comment);

								return {
									title: parsedTitle,
									comment: parsedContent,
									src: comment.author?.profilePictureUrl ?? DefaultProfilePicture,
									alt: `profile of ${comment.author?.username ?? 'deleted user'}`,
									href: `/comments/${comment.id}`,
									isPrivate: false,
								};
							})}
						/>
					</Group>
				{/each}
			{/if}
		{:else}
			{#each Array(page.data.comments?.length ?? 0) as _, i (i)}
				<ListPlaceholder
					class="h-60 w-full animate-pulse space-y-4 divide-y divide-gray-200 p-4 shadow dark:divide-gray-700 dark:border-gray-700"
				/>
			{/each}
		{/if}
	</div>
</main>

<style>
	#comment-container {
		display: grid;
		grid-template-columns: repeat(4.5, 1fr);
		grid-template-rows: 0fr repeat(4, 1fr);
		grid-column-gap: 0px;
		grid-row-gap: 0px;
	}

	#comment-container-sidebar {
		grid-area: 1 / 1 / 6 / 2;
		align-self: start;
	}

	#comment-container-body {
		grid-area: 2 / 2 / 6 / 25;
	}

	@media screen and (max-width: 767px) {
		#comment-container-sidebar {
			display: none;
		}

		#comment-container {
			display: flex;
			flex-direction: column;
			justify-content: center;
			align-items: center;
		}

		#comment-container-body {
			grid-area: unset;
			width: 100%;
			padding: 1rem;
		}
	}
</style>
