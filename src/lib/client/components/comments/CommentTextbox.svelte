<script lang="ts">
	import { createComment, editComment } from '#lib/client/api/comments.ts';
	import { FAILURE_TOAST_OPTIONS, SUCCESS_TOAST_OPTIONS } from '#lib/client/constants/toasts.ts';
	import { readApiJson } from '#lib/client/helpers/apiJson.ts';
	import { convertToMarkdown, htmlToMarkdown } from '#lib/client/helpers/comments.ts';
	import {
		getApplicationConfiguration,
		getAuthenticatedUser,
		getCommentTree,
	} from '#lib/client/helpers/context.ts';
	import { COMMENT_TEXT_AREA_ROWS } from '#lib/shared/constants/comments.ts';
	import type { TApiResponse } from '#lib/shared/types/api.ts';
	import type { TComment } from '#lib/shared/types/comments.ts';
	import { toast } from '@zerodevx/svelte-toast';
	import Button from 'flowbite-svelte/Button.svelte';
	import TabItem from 'flowbite-svelte/TabItem.svelte';
	import Tabs from 'flowbite-svelte/Tabs.svelte';
	import Textarea from 'flowbite-svelte/Textarea.svelte';
	import { onMount } from 'svelte';
	import EmojiSearch from '../reusable/EmojiSearch.svelte';

	type Props = {
		onCommentCreate?: (() => void) | null;
		onCommentEdit?: (() => void) | null;
		postId: string;
		content?: string;
		commentId?: string | null;
		parentCommentId?: string | null;
		editMode?: boolean;
	};

	let {
		onCommentCreate = null,
		onCommentEdit = null,
		postId,
		commentId = null,
		parentCommentId = null,
		content = '',
		editMode = false,
	}: Props = $props();

	let commentCreating = $state(false);
	let commentEditing = $state(false);
	// svelte-ignore state_referenced_locally
	let commentContent = $state(htmlToMarkdown(content));
	let commentContentMarkdown = $state('');
	const createCommentButtonDisabled = $derived(commentCreating || commentContent.length === 0);
	const editCommentButtonDisabled = $derived(commentEditing || commentContent.length === 0);

	const user = getAuthenticatedUser();
	const commentTree = getCommentTree();
	const applicationConfiguration = getApplicationConfiguration();

	const handleOnInput = async (event: Event) => {
		const target = event.target as HTMLTextAreaElement;
		commentContentMarkdown = await convertToMarkdown(target.value);
	};

	const handleEmoji = async (targetEmoji: string) => {
		const emojiPadding = ` ${targetEmoji} `;
		if (
			commentContent.length + emojiPadding.length >
			$applicationConfiguration.maximumCommentContentLength
		)
			return;

		commentContent += emojiPadding;
		commentContentMarkdown = await convertToMarkdown(commentContent);
	};

	const handleCommentEdit = async () => {
		if (!$user) return;
		if (!commentContent) return;
		if (commentContent.length > $applicationConfiguration.maximumCommentContentLength) return;
		if (!commentId) return;

		commentEditing = true;
		const response = await editComment(postId, commentId, commentContentMarkdown);
		if (response.ok) {
			const responseData = await readApiJson<TApiResponse<TComment>>(response);
			const newComment = responseData.data;

			toast.push('The comment was edited successfully', SUCCESS_TOAST_OPTIONS);

			commentTree.update((commentTree) => {
				commentTree.editComment(
					newComment.id,
					commentContentMarkdown,
					new Date(newComment.updatedAt),
				);
				return commentTree;
			});

			onCommentEdit?.();
			commentEditing = false;
		} else {
			toast.push('An error occured while editing your comment', FAILURE_TOAST_OPTIONS);
		}
	};

	const handleCommentCreate = async () => {
		if (!$user) return;
		if (!commentContent) return;
		if (commentContent.length > $applicationConfiguration.maximumCommentContentLength) return;

		commentCreating = true;
		const response = await createComment(postId, {
			content: commentContentMarkdown,
			parentCommentId,
		});
		commentCreating = false;

		if (response.ok) {
			toast.push('The comment was posted successfully', SUCCESS_TOAST_OPTIONS);

			const responseData = await readApiJson<TApiResponse<TComment>>(response);
			const newComment = responseData.data;

			commentTree.update((commentTree) => {
				commentTree.addComment({
					...newComment,
					author: $user
						? {
								id: $user.id,
								username: $user.username,
								profilePictureUrl: $user.profilePictureUrl,
							}
						: newComment.author,
				});
				return commentTree;
			});

			onCommentCreate?.();
			commentContent = '';
			commentContentMarkdown = '';
		} else {
			toast.push('An error occured while posting your comment', FAILURE_TOAST_OPTIONS);
		}
	};

	onMount(() => {
		if (content.length > 0) {
			convertToMarkdown(content).then((markdownResult) => {
				commentContentMarkdown = markdownResult;
			});
		}
	});
</script>

<Tabs style="underline">
	<TabItem open title="Your comment">
		<div class="flex flex-col space-y-2">
			<div class="flex">
				<EmojiSearch {handleEmoji} />
			</div>

			<Textarea
				class="w-full"
				bind:value={commentContent}
				placeholder="Leave a comment on this post... Feel free to use emojis, links and markdown!"
				rows={COMMENT_TEXT_AREA_ROWS}
				maxlength={$applicationConfiguration.maximumCommentContentLength}
				oninput={handleOnInput}
			/>
			<p class="leading-none dark:text-gray-400">
				{commentContent.length} / {$applicationConfiguration.maximumCommentContentLength}
			</p>
		</div>
		{#if !editMode}
			<Button
				disabled={createCommentButtonDisabled}
				color="blue"
				class="mt-5 {createCommentButtonDisabled ? '' : 'opacity-100!'}"
				onclick={handleCommentCreate}
			>
				Post comment
			</Button>
		{:else}
			<Button
				disabled={editCommentButtonDisabled}
				color="blue"
				class="mt-5 {editCommentButtonDisabled ? '' : 'opacity-100!'}"
				onclick={handleCommentEdit}
			>
				Edit comment
			</Button>
		{/if}
	</TabItem>
	<TabItem title="Preview your markdown comment">
		<div class="z-10 flex flex-col p-4 text-left dark:border-gray-600 dark:bg-gray-700">
			{#if commentContentMarkdown.length > 0}
				<p class="flex items-center text-sm font-normal text-gray-500 dark:text-gray-400">
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					{@html commentContentMarkdown}
				</p>
			{:else}
				<p class="flex items-center text-sm font-normal text-gray-500 dark:text-gray-400">
					Preview will come here
				</p>
			{/if}
		</div>
	</TabItem>
</Tabs>
