<script lang="ts">
	import { getAuthenticatedUser, getCommentTree } from '#lib/client/helpers/context.ts';
	import { MAXIMUM_COMMENTS_PER_POST } from '#lib/shared/constants/posts.ts';
	import { isModerationRole } from '#lib/shared/helpers/auth/role.ts';
	import type { TPostDetail, TSimilarityPost } from '#lib/shared/types/posts.ts';
	import ExclamationCircleSolid from 'flowbite-svelte-icons/ExclamationCircleSolid.svelte';
	import Alert from 'flowbite-svelte/Alert.svelte';
	import CommentTextbox from '../../comments/CommentTextbox.svelte';
	import CommentsContainer from '../../comments/CommentsContainer.svelte';
	import PostImageMetadata from './PostImageMetadata.svelte';
	import PostMetadata from './PostMetadata.svelte';

	type Props = {
		post: TPostDetail;
		similarPosts: TSimilarityPost[];
		similarities: Record<string, number>;
		totalPostCommentCount?: string;
		hasLikedPost?: boolean;
	};

	let {
		post,
		totalPostCommentCount = '0',
		hasLikedPost = false,
		similarPosts = [],
		similarities = {},
	}: Props = $props();

	const user = getAuthenticatedUser();
	const commentTree = getCommentTree();

	const showModerationAlert = $derived.by(() => {
		if (post.moderationStatus === 'APPROVED') return false;
		if (!$user) return false;
		return isModerationRole($user.role) || $user.id === post.author?.id;
	});

	const uniqueAnimeSources = $derived.by(() => {
		return post.sources
			.filter((s) => s.sourceType === 'ANIME')
			.filter((s, index, self) => index === self.findIndex((t) => t.sourceTitle === s.sourceTitle));
	});
</script>

<div class="space-y-5">
	{#if showModerationAlert}
		{#if post.moderationStatus === 'REJECTED'}
			<Alert color="red" class="mb-4">
				<div class="flex items-center gap-2">
					<ExclamationCircleSolid class="h-5 w-5" />
					<span class="font-medium">
						This post has been rejected by the moderation team and is not visible to the public.
					</span>
				</div>
			</Alert>
		{:else if post.moderationStatus === 'PENDING'}
			<Alert color="yellow" class="mb-4">
				<div class="flex items-center gap-2">
					<ExclamationCircleSolid class="h-5 w-5" />
					<span class="font-medium">This post is currently pending moderation review.</span>
				</div>
			</Alert>
		{/if}
	{/if}

	<section class="space-y-2">
		<PostImageMetadata {hasLikedPost} {post} />
	</section>

	<section class="space-y-2">
		<PostMetadata {post} {similarPosts} {similarities} />
	</section>

	{#if post.sources.some((s) => s.sourceType === 'ANIME')}
		<section class="space-y-2">
			<p class="text-lg dark:text-white">Anime Info:</p>
			<div class="flex flex-wrap gap-2">
				{#each uniqueAnimeSources as source (source.id)}
					<a
						href="/posts/source/{encodeURIComponent(source.sourceTitle)}"
						class="text-blue-500 hover:underline"
					>
						Posts from "{source.sourceTitle}"
					</a>
					<a
						href="/anime/{source.sourceTitle.toLowerCase().replaceAll(' ', '_')}"
						class="text-blue-500 hover:underline"
					>
						Search "{source.sourceTitle}" on Jikan
					</a>
				{/each}
			</div>
		</section>
	{/if}
</div>

<div class="space-y-2">
	{#if $user && $commentTree.getCount() < MAXIMUM_COMMENTS_PER_POST}
		<CommentTextbox postId={post.id} />
	{:else if $user}
		<p class="text-lg text-gray-500 italic dark:text-gray-400">
			The maximum of {MAXIMUM_COMMENTS_PER_POST} comments has been reached. Sorry :((
		</p>
	{/if}
	<p class="text-lg dark:text-white">Comments: {totalPostCommentCount}</p>
	<CommentsContainer postCommentCount={post.commentCount} />
</div>
