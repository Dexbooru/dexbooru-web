<script lang="ts">
	import { getUpdatedPost } from '#lib/client/helpers/context.ts';
	import {
		NSFW_PREVIEW_IMAGE_SUFFIX,
		ORIGINAL_IMAGE_SUFFIX,
		PREVIEW_IMAGE_SUFFIX,
	} from '#lib/shared/constants/images.ts';
	import { findVideoUrlForImage } from '#lib/shared/helpers/media.ts';
	import type { TPostDetail } from '#lib/shared/types/posts.ts';
	import Table from 'flowbite-svelte/Table.svelte';
	import TableBody from 'flowbite-svelte/TableBody.svelte';
	import TableBodyCell from 'flowbite-svelte/TableBodyCell.svelte';
	import TableBodyRow from 'flowbite-svelte/TableBodyRow.svelte';
	import TableHead from 'flowbite-svelte/TableHead.svelte';
	import TableHeadCell from 'flowbite-svelte/TableHeadCell.svelte';
	import ImageCollection from '../../images/ImageCollection.svelte';
	import PostActions from '../PostActions.svelte';

	type Props = {
		post: TPostDetail;
		hasLikedPost?: boolean;
	};

	const getOriginalSizedImageUrls = (post: Partial<TPostDetail>) => {
		return (post.imageUrls ?? []).filter((imageUrl) => {
			if (imageUrl.includes(ORIGINAL_IMAGE_SUFFIX)) return true;
			return (
				!imageUrl.includes(PREVIEW_IMAGE_SUFFIX) && !imageUrl.includes(NSFW_PREVIEW_IMAGE_SUFFIX)
			);
		});
	};

	const getOriginalImageDimensions = (
		imagesMetadata: {
			imageWidth: number;
			imageHeight: number;
			imageFileName: string;
			imageUrl: string;
		}[],
		originalUrls: string[],
	) => {
		return imagesMetadata.filter((metadata) => originalUrls.includes(metadata.imageUrl));
	};

	const getPostImageMetadata = (post: Partial<TPostDetail>) => {
		return (post.imageUrls ?? []).map((imageUrl, index) => {
			const imageUrlParts = imageUrl.split('/');
			const imageFileName = `${imageUrlParts[imageUrlParts.length - 1]}.webp`;
			const imageWidth = (post.imageWidths ?? [])[index] ?? 0;
			const imageHeight = (post.imageHeights ?? [])[index] ?? 0;

			return {
				imageFileName,
				imageUrl,
				imageHeight,
				imageWidth,
			};
		});
	};

	let { post, hasLikedPost = false }: Props = $props();
	let originalSizedImageUrls = $derived(getOriginalSizedImageUrls(post));
	let imagesMetadata = $derived(getPostImageMetadata(post));
	let originalImageDimensions = $derived(
		getOriginalImageDimensions(imagesMetadata, originalSizedImageUrls),
	);

	const updatedPost = getUpdatedPost();
	const videoUrls = $derived($updatedPost.videoUrls ?? post.videoUrls ?? []);
</script>

{#if Object.keys($updatedPost).length > 0 && $updatedPost.imageUrls !== undefined}
	<ImageCollection
		imageUrls={getOriginalSizedImageUrls($updatedPost)}
		videoUrls={$updatedPost.videoUrls}
		imageDimensions={getOriginalImageDimensions(
			getPostImageMetadata($updatedPost),
			getOriginalSizedImageUrls($updatedPost),
		)}
		imagesAlt={$updatedPost.description ?? post.description}
	/>
{:else}
	<ImageCollection
		imageUrls={originalSizedImageUrls}
		videoUrls={post.videoUrls}
		imageDimensions={originalImageDimensions}
		imagesAlt={post.description}
	/>
{/if}

<p class="text-lg dark:text-white">
	Total files in post: <span class=" dark:text-gray-400">
		{Object.keys($updatedPost).length > 0 && $updatedPost.imageUrls !== undefined
			? getOriginalSizedImageUrls($updatedPost).length
			: originalSizedImageUrls.length}
	</span>
</p>

<PostActions
	likedPost={hasLikedPost}
	{post}
	postId={post.id}
	likes={post.likes}
	author={post.author}
/>

{#if imagesMetadata.length > 0}
	<p class="text-lg dark:text-white">Post images metadata:</p>
	<div class="overflow-x-auto">
		<Table hoverable={true}>
			<TableHead>
				<TableHeadCell>Filename</TableHeadCell>
				<TableHeadCell>Width (px)</TableHeadCell>
				<TableHeadCell>Height (px)</TableHeadCell>
				<TableHeadCell>
					<span class="sr-only">Download image</span>
				</TableHeadCell>
			</TableHead>
			<TableBody class="w-1/2! divide-y">
				{#each Object.keys($updatedPost).length > 0 && $updatedPost.imageUrls ? getPostImageMetadata($updatedPost) : imagesMetadata as { imageFileName, imageWidth, imageHeight, imageUrl } (imageUrl)}
					{#if imageFileName.includes(ORIGINAL_IMAGE_SUFFIX) || (!imageFileName.includes(NSFW_PREVIEW_IMAGE_SUFFIX) && imageFileName.includes(PREVIEW_IMAGE_SUFFIX))}
						<TableBodyRow>
							<TableBodyCell>{imageFileName}</TableBodyCell>
							<TableBodyCell>{imageWidth}</TableBodyCell>
							<TableBodyCell>{imageHeight}</TableBodyCell>
							<TableBodyCell>
								<a
									target="_blank"
									href={imageUrl}
									class="text-primary-600 dark:text-primary-500 font-medium hover:underline"
								>
									Download image
								</a>
							</TableBodyCell>
						</TableBodyRow>
						{@const videoUrl = imageFileName.includes(ORIGINAL_IMAGE_SUFFIX)
							? findVideoUrlForImage(imageUrl, videoUrls)
							: undefined}
						{#if videoUrl}
							<TableBodyRow>
								<TableBodyCell>
									{videoUrl.split('/').at(-1)}.mp4
								</TableBodyCell>
								<TableBodyCell>{imageWidth}</TableBodyCell>
								<TableBodyCell>{imageHeight}</TableBodyCell>
								<TableBodyCell>
									<a
										target="_blank"
										href={videoUrl}
										class="text-primary-600 dark:text-primary-500 font-medium hover:underline"
									>
										Download video
									</a>
								</TableBodyCell>
							</TableBodyRow>
						{/if}
					{/if}
				{/each}
			</TableBody>
		</Table>
	</div>
{/if}
