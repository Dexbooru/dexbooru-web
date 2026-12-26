<script lang="ts">
	import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
	import { likePost } from '#lib/client/api/posts.ts';
	import {
		COLLECTIONS_MODAL_NAME,
		DELETE_POST_MODAL_NAME,
		EDIT_POST_MODAL_NAME,
		REPORT_MODAL_NAME,
		REPORT_POST_LIST_MODAL_NAME,
	} from '#lib/client/constants/layout.ts';
	import {
		FAILURE_TOAST_OPTIONS,
		LIKE_RATE_LIMIT_TOAST_OPTIONS,
		SUCCESS_TOAST_OPTIONS,
	} from '#lib/client/constants/toasts.ts';
	import {
		getActiveModal,
		getAuthenticatedUser,
		getUpdatedPost,
	} from '#lib/client/helpers/context.ts';
	import { normalizeCount } from '#lib/client/helpers/posts.ts';
	import { isModerationRole } from '#lib/shared/helpers/auth/role.ts';
	import type { TPost } from '#lib/shared/types/posts.ts';
	import { toast } from '@zerodevx/svelte-toast';
	import ExclamationCircleSolid from 'flowbite-svelte-icons/ExclamationCircleSolid.svelte';
	import HeartSolid from 'flowbite-svelte-icons/HeartSolid.svelte';
	import PenSolid from 'flowbite-svelte-icons/PenSolid.svelte';
	import TrashBinSolid from 'flowbite-svelte-icons/TrashBinSolid.svelte';
	import Button from 'flowbite-svelte/Button.svelte';

	type Props = {
		post: TPost;
		postId: string;
		likes: number;
		author: {
			id: string;
			username: string;
			profilePictureUrl: string;
		} | null;
		likedPost?: boolean;
	};

	let { post, postId, likes = $bindable(), author, likedPost = false }: Props = $props();

	const user = getAuthenticatedUser();
	const activeModal = getActiveModal();
	const updatedPost = getUpdatedPost();

	let postLikeLoading = $state(false);
	let hasLikedPost = $derived(likedPost);
	/** Increments on each 429 so `{#key}` remounts and replay the shake animation */
	let likeShakeGeneration = $state(0);

	const handleModalOpen = (focusedModalName: string, data: unknown) => {
		activeModal.set({
			isOpen: true,
			focusedModalName: focusedModalName,
			modalData: data,
		});
	};

	const handleLikePost = async () => {
		if (!$user) {
			toast.push(
				'Please sign-in or register for an account to able to like posts',
				FAILURE_TOAST_OPTIONS,
			);
			return;
		}
		postLikeLoading = true;
		const response = await likePost(postId, { action: hasLikedPost ? 'dislike' : 'like' });
		postLikeLoading = false;

		if (response.ok) {
			toast.push(
				`${hasLikedPost ? 'Disliked' : 'Liked'} the post successfully!`,
				SUCCESS_TOAST_OPTIONS,
			);

			likes = hasLikedPost ? likes - 1 : likes + 1;
			hasLikedPost = !hasLikedPost;

			updatedPost.update((post) => {
				post.likes = likes;
				return post;
			});
		} else if (response.status === HttpStatus.TooManyRequests) {
			likeShakeGeneration += 1;
			toast.push(
				'Whoa, eager beaver — give the heart (and our server) a moment to breathe. Try again shortly.',
				LIKE_RATE_LIMIT_TOAST_OPTIONS,
			);
			// Do not adjust `likes`, `updatedPost`, or liked state; server rejected the action.
		} else {
			toast.push(
				`There was an error while ${hasLikedPost ? 'disliking' : 'liking'}  the post!`,
				FAILURE_TOAST_OPTIONS,
			);
		}
	};
</script>

<div class="flex flex-col gap-3 lg:flex-row lg:flex-wrap">
	{#if post.moderationStatus !== 'REJECTED'}
		{#key likeShakeGeneration}
			<div
				class="like-shake-host w-full lg:w-auto"
				class:like-shake-host--active={likeShakeGeneration > 0}
			>
				<Button
					disabled={postLikeLoading}
					onclick={handleLikePost}
					color="green"
					class="flex w-full items-center justify-center space-x-3 lg:w-auto"
				>
					<HeartSolid color={hasLikedPost ? 'red' : 'inherit'} role="icon" style="bg-red" />
					<span>
						{normalizeCount(likes)}
						{#if $user}
							- Like post
						{/if}
					</span>
				</Button>
			</div>
		{/key}
	{/if}

	{#if $user}
		<Button
			onclick={() =>
				activeModal.set({
					isOpen: true,
					focusedModalName: COLLECTIONS_MODAL_NAME,
					modalData: { post },
				})}
			class="w-full lg:w-auto"
		>
			Add/remove from collections
		</Button>
	{/if}

	<Button href="/collections/post/{postId}" class="w-full space-x-2 lg:w-auto" color="blue">
		<span>View collections</span>
	</Button>

	<Button
		onclick={() => handleModalOpen(REPORT_MODAL_NAME, { post })}
		class="w-full space-x-2 lg:w-auto"
		color="yellow"
	>
		<span>Report post</span>
		<ExclamationCircleSolid />
	</Button>

	{#if $user && isModerationRole($user.role) && post.moderationStatus !== 'REJECTED'}
		<Button
			onclick={() => handleModalOpen(REPORT_POST_LIST_MODAL_NAME, { post })}
			class="w-full space-x-2 lg:w-auto"
			color="red"
		>
			<span>Show reports</span>
		</Button>
	{/if}

	{#if $user && (author?.id === $user.id || $user.role === 'OWNER')}
		<div class="flex w-full flex-col gap-3 lg:w-auto lg:flex-row">
			<Button
				color="green"
				class="w-full space-x-2 lg:w-auto"
				onclick={() =>
					handleModalOpen(EDIT_POST_MODAL_NAME, {
						post,
						handleUpdatePost: (updatedPost: TPost) => {
							post = updatedPost;
						},
					})}
			>
				<span>Edit post</span>
				<PenSolid />
			</Button>
			<Button
				class="w-full space-x-2 lg:w-auto"
				onclick={() => handleModalOpen(DELETE_POST_MODAL_NAME, { post })}
				color="red"
			>
				<span>Delete post</span>
				<TrashBinSolid />
			</Button>
		</div>
	{/if}
</div>

<style>
	@keyframes like-button-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		15% {
			transform: translateX(-9px);
		}
		30% {
			transform: translateX(8px);
		}
		45% {
			transform: translateX(-6px);
		}
		60% {
			transform: translateX(5px);
		}
		75% {
			transform: translateX(-3px);
		}
	}

	.like-shake-host--active {
		animation: like-button-shake 0.45s ease-in-out;
		transform-origin: center;
	}

	@media (prefers-reduced-motion: reduce) {
		.like-shake-host--active {
			animation: none;
		}
	}
</style>
