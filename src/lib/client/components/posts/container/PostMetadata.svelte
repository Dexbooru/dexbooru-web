<script lang="ts">
	import { getCommentTree, getUpdatedPost } from '#lib/client/helpers/context.ts';
	import { formatNumberWithCommas, roundNumber } from '#lib/client/helpers/posts.ts';
	import { DELETED_ACCOUNT_HEADING } from '#lib/shared/constants/auth.ts';
	import { formatDate } from '#lib/shared/helpers/dates.ts';
	import { capitalize } from '#lib/shared/helpers/util.ts';
	import type { TPostDetail, TSimilarityPost } from '#lib/shared/types/posts.ts';
	import LabelContainer from '../../labels/LabelContainer.svelte';
	import CopyToClipboardButton from '../../reusable/CopyToClipboardButton.svelte';

	type Props = {
		post: TPostDetail;
		similarPosts: TSimilarityPost[];
		similarities: Record<string, number>;
	};

	let { post, similarPosts, similarities }: Props = $props();

	const updatedPost = getUpdatedPost();
	const commentTree = getCommentTree();
</script>

<p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg dark:text-white">
	<span class="inline-flex max-w-full items-center gap-1 break-all">
		ID: <span class="dark:text-gray-400">{post.id}</span>
		<CopyToClipboardButton value={post.id} label="Copy post id" successMessage="Post id copied" />
	</span>
	<a
		href="/similarity-search?postId={encodeURIComponent(post.id)}"
		class="text-sm text-blue-500 hover:underline"
	>
		Find similar images
	</a>
</p>

<p class="text-lg dark:text-white">
	Moderation status: <span class=" dark:text-gray-400">{capitalize(post.moderationStatus)}</span>
</p>

<p class="text-lg dark:text-white">
	Uploaded at: <span class=" dark:text-gray-400">{formatDate(post.createdAt)}</span>
</p>

<p class="text-lg dark:text-white">
	Last updated at: <span class=" dark:text-gray-400">
		{formatDate($updatedPost.updatedAt ?? post.updatedAt)}
	</span>
</p>

<p class="text-lg dark:text-white">
	Author Username: <span class=" dark:text-gray-400">
		{#if post.author}
			<a class="underline" href="/profile/{post.author.username}">{post.author.username}</a>
		{:else}
			{DELETED_ACCOUNT_HEADING}
		{/if}
	</span>
</p>

{#if post.author}
	<p class="inline-flex max-w-full items-center gap-1 text-lg dark:text-white">
		Author ID: <span class="break-all dark:text-gray-400">{post.author.id}</span>
		<CopyToClipboardButton
			value={post.author.id}
			label="Copy author id"
			successMessage="Author id copied"
		/>
	</p>
{/if}

<p class="text-lg break-all whitespace-pre-wrap dark:text-white">
	Source link: <a
		target="_blank"
		referrerpolicy="no-referrer"
		class="underline"
		href={$updatedPost.sourceLink ?? post.sourceLink}
	>
		{$updatedPost.sourceLink ?? post.sourceLink}
	</a>
</p>

{#if post.sources.length > 0}
	{@const uniqueCharacterNames = [...new Set(post.sources.map((s) => s.characterName))]}
	<p class="text-lg whitespace-pre-wrap dark:text-white">
		Character names: <span class="dark:text-gray-400">
			{#each uniqueCharacterNames as characterName, i (characterName)}
				<a class="underline" href="/posts/character/{encodeURIComponent(characterName)}">
					{capitalize(characterName)}
				</a>{#if i < uniqueCharacterNames.length - 1},
				{/if}
			{/each}
		</span>
	</p>

	{@const uniqueSourceTitles = [...new Set(post.sources.map((s) => s.sourceTitle))]}
	<p class="text-lg whitespace-pre-wrap dark:text-white">
		Source titles: <span class="dark:text-gray-400">
			{#each uniqueSourceTitles as sourceTitle, i (sourceTitle)}
				<a class="underline" href="/posts/source/{encodeURIComponent(sourceTitle)}">
					{sourceTitle}
				</a>{#if i < uniqueSourceTitles.length - 1},
				{/if}
			{/each}
		</span>
	</p>

	<p class="text-lg whitespace-pre-wrap dark:text-white">
		Source types: <span class="dark:text-gray-400">
			{capitalize(post.sources.map((source) => source.sourceType).join(', '))}
		</span>
	</p>
{/if}

<p class="text-lg whitespace-pre-wrap dark:text-white">
	Description: <br /><span class="dark:text-gray-400">
		{$updatedPost.description ?? post.description}
	</span>
</p>

<p class="text-lg dark:text-white">
	Is Nsfw?: <span class="dark:text-gray-400">{post.isNsfw ? 'Yes' : 'No'}</span>
</p>

<p class="text-lg dark:text-white">
	Comment count: <span class=" dark:text-gray-400">
		{formatNumberWithCommas(Math.max(post.commentCount, $commentTree.getCount()))}
	</span>
</p>

<p class="text-lg dark:text-white">
	Likes: <span class=" dark:text-gray-400">
		{formatNumberWithCommas($updatedPost.likes ?? post.likes)}
	</span>
</p>

<p class="text-lg dark:text-white">
	Views: <span class=" dark:text-gray-400">{formatNumberWithCommas(post.views)}</span>
</p>

<div class="space-y-1">
	<p class="text-lg dark:text-white">Tags</p>
	<LabelContainer labelType="tag" labelColor="red" labels={post.tags} />
</div>

<div class="space-y-1">
	<p class="text-lg dark:text-white">Artists</p>
	<LabelContainer labelType="artist" labelColor="green" labels={post.artists} />
</div>

{#if similarPosts.length > 0}
	<p class="text-lg dark:text-white">Similar posts (found {similarPosts.length})</p>
	<section class="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-4">
		{#each similarPosts as post (post.id)}
			<div class="flex flex-col items-center">
				<a href="/posts/{post.id}" class="block w-full max-w-[200px]">
					<img
						width="200"
						height="200"
						alt={post.tagString + post.artistString}
						src={post.imageUrls[0]}
						class="h-auto w-full max-w-full rounded-lg object-contain transition-transform duration-200 hover:scale-105"
					/>
				</a>
				<span class="mt-2 text-center text-sm dark:text-gray-300">
					Similarity: {roundNumber(similarities[post.id] ?? 0, 2)}%
				</span>
			</div>
		{/each}
	</section>
{/if}
