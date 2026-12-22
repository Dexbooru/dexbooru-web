<script lang="ts">
	import DefaultCollectionPicture from '#lib/client/assets/default_post_collection_picture.webp';
	import DefaultPostPicture from '#lib/client/assets/default_post_picture.webp';
	import type { TCarouselTransitionFunction } from '#lib/client/types/images.ts';
	import {
		COLLECTION_CAROUSEL_IMAGE_CLASS_NAME,
		COLLECTION_THUMBNAIL_HEIGHT,
		COLLECTION_THUMBNAIL_WIDTH,
		POST_CAROUSEL_IMAGE_CLASS_NAME,
		POST_PICTURE_PREVIEW_HEIGHT,
		POST_PICTURE_PREVIEW_WIDTH,
	} from '#lib/shared/constants/images.ts';
	import { getAuthenticatedUserPreferences } from '#lib/client/helpers/context.ts';
	import Carousel from 'flowbite-svelte/Carousel.svelte';
	import CarouselIndicators from 'flowbite-svelte/CarouselIndicators.svelte';
	import Controls from 'flowbite-svelte/Controls.svelte';
	import { type Component } from 'svelte';
	import type { HTMLImgAttributes } from 'svelte/elements';

	type Props = {
		resourceType: 'collections' | 'posts';
		resourceHref?: string | null;
		imageUrls: string[];
		imagesAlt?: string | null;
		slideDuration?: number;
		transitionFunction?: TCarouselTransitionFunction | null;
	};

	type SlideProps = {
		Slide: Component<{ image: HTMLImgAttributes; class?: string }>;
		index: number;
	};

	let {
		resourceType,
		resourceHref = null,
		imageUrls,
		imagesAlt = null,
		slideDuration = 750,
		transitionFunction = null,
	}: Props = $props();

	const userPreferences = getAuthenticatedUserPreferences();

	let imagesData: HTMLImgAttributes[] = $derived(
		imageUrls.map((_, index) => {
			return {
				src: null,
				width: resourceType === 'posts' ? POST_PICTURE_PREVIEW_WIDTH : COLLECTION_THUMBNAIL_WIDTH,
				height:
					resourceType === 'posts' ? POST_PICTURE_PREVIEW_HEIGHT : COLLECTION_THUMBNAIL_HEIGHT,
				alt: imagesAlt
					? `${index + 1} - ${imagesAlt}`
					: `image content in carousel slide ${index + 1}`,
				loading: 'lazy',
				style: 'transition: opacity 0.5s; opacity: 0;',
				onload: (event) => {
					const image = event.target as HTMLImageElement;
					image.style.opacity = '1.0';
				},
				onerror: (event) => {
					const image = event.target as HTMLImageElement;
					image.src = resourceType === 'posts' ? DefaultPostPicture : DefaultCollectionPicture;
				},
			};
		}),
	);

	const downloadSlideImage = (slideIndex: number): HTMLImgAttributes => {
		const image = imagesData[slideIndex];
		if (!image) throw new Error('Carousel image index out of bounds');
		if (image.src !== null) return image;

		image.src = imageUrls[slideIndex] ?? null;
		return image;
	};
</script>

{#if imageUrls.length > 0}
	<Carousel images={imagesData} {slideDuration} transition={transitionFunction ?? undefined}>
		{#snippet slide({ Slide, index }: SlideProps)}
			<a href={resourceHref}>
				<Slide
					class="object-contain {resourceType === 'collections'
						? COLLECTION_CAROUSEL_IMAGE_CLASS_NAME
						: POST_CAROUSEL_IMAGE_CLASS_NAME}"
					image={downloadSlideImage(index)}
				/>
			</a>
		{/snippet}
		{#if imageUrls.length > 1 && !$userPreferences.hideImageCarousel}
			<Controls />
			<CarouselIndicators />
		{/if}
	</Carousel>
{/if}
