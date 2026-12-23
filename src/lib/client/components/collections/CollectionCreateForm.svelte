<script lang="ts">
	import { enhance } from '$app/forms';
	import { FAILURE_TOAST_OPTIONS, SUCCESS_TOAST_OPTIONS } from '#lib/client/constants/toasts.ts';
	import {
		getApplicationConfiguration,
		getCollectionPage,
		getCollectionPaginationData,
		getOriginalCollectionPage,
		getUserCollections,
	} from '#lib/client/helpers/context.ts';
	import { filesToBase64Strings } from '#lib/client/helpers/images.ts';
	import {
		COLLECTION_THUMBNAIL_HEIGHT,
		COLLECTION_THUMBNAIL_WIDTH,
		FILE_IMAGE_ACCEPT,
	} from '#lib/shared/constants/images.ts';
	import { isFileImage } from '#lib/shared/helpers/images.ts';
	import type { TCollectionListItem } from '#lib/shared/types/collections.ts';
	import { toast } from '@zerodevx/svelte-toast';
	import CalendarEditSolid from 'flowbite-svelte-icons/CalendarEditSolid.svelte';
	import Button from 'flowbite-svelte/Button.svelte';
	import Checkbox from 'flowbite-svelte/Checkbox.svelte';
	import Fileupload from 'flowbite-svelte/Fileupload.svelte';
	import ImagePlaceholder from 'flowbite-svelte/ImagePlaceholder.svelte';
	import Img from 'flowbite-svelte/Img.svelte';
	import Input from 'flowbite-svelte/Input.svelte';
	import Label from 'flowbite-svelte/Label.svelte';
	import Textarea from 'flowbite-svelte/Textarea.svelte';

	type Props = {
		isOpen: boolean;
	};

	let { isOpen = $bindable() }: Props = $props();

	let collectionCreating: boolean = $state(false);
	let title: string = $state('');
	let description: string = $state('');
	let thumbnailFile: File | null = $state(null);
	let thumbnailBase64: string = $state('');
	let thumbnailLoading: boolean = $state(false);
	let createCollectionButtonDisabled = $derived.by(() => {
		return !(
			isTitleValid(title) &&
			isDescriptionValid(description) &&
			((thumbnailFile === null && !thumbnailLoading) ||
				(thumbnailFile !== null &&
					thumbnailBase64.length > 0 &&
					isFileImage(thumbnailFile) &&
					thumbnailFile.size / 1000 / 1000 <=
						$applicationConfiguration.maximumCollectionThumbnailSizeMb))
		);
	});
	const createCollectionSubmitDisabled = $derived(
		createCollectionButtonDisabled || collectionCreating,
	);
	let isNsfw: boolean = $state(false);

	const collectionPaginationData = getCollectionPaginationData();
	const originalCollectionPage = getOriginalCollectionPage();
	const collectionPage = getCollectionPage();
	const userCollections = getUserCollections();
	const applicationConfiguration = getApplicationConfiguration();

	const isTitleValid = (value: string) => {
		if (value.length === 0) return false;
		return value.length <= $applicationConfiguration.maximumCollectionTitleLength;
	};

	const isDescriptionValid = (value: string) => {
		if (value.length === 0) return false;
		return value.length <= $applicationConfiguration.maximumCollectionDescriptionLength;
	};

	const resetFileUploadState = () => {
		thumbnailLoading = false;
		thumbnailBase64 = '';
		thumbnailFile = null;
	};

	const closeModal = () => {
		if (isOpen) {
			isOpen = false;
		}
	};

	const onFileChange = async (event: Event) => {
		thumbnailLoading = true;

		const target = event.target as HTMLInputElement;
		const files = target.files;
		if (!files || files.item(0) === null) {
			toast.push(
				'An unexpected error occured while uploading the collection thumbnail',
				FAILURE_TOAST_OPTIONS,
			);
			resetFileUploadState();
			return;
		}

		const file = files.item(0) as File;
		if (file.size / 1000 / 1000 > $applicationConfiguration.maximumCollectionThumbnailSizeMb) {
			toast.push(
				`The collection thumbnail image has a maximum size of ${$applicationConfiguration.maximumCollectionThumbnailSizeMb} MB`,
				FAILURE_TOAST_OPTIONS,
			);
			resetFileUploadState();
			return;
		}

		if (!isFileImage(file)) {
			toast.push('The collection thumbnail must be in an image format', FAILURE_TOAST_OPTIONS);
			resetFileUploadState();
			return;
		}

		const { failedFiles, results } = await filesToBase64Strings([file]);
		if (failedFiles.length > 0) {
			toast.push(
				'An unexpected error while parsing the provided collection thumbnail image',
				FAILURE_TOAST_OPTIONS,
			);
			resetFileUploadState();
			return;
		}

		thumbnailLoading = false;
		thumbnailBase64 = results[0]?.imageBase64 ?? '';
		thumbnailFile = results[0]?.file ?? null;
	};
</script>

<form
	use:enhance={() => {
		collectionCreating = true;

		return async ({ result }) => {
			collectionCreating = false;

			if (result.type === 'success') {
				toast.push('Collection created successfully', SUCCESS_TOAST_OPTIONS);
				title = '';
				description = '';
				isNsfw = false;
				resetFileUploadState();
				closeModal();

				const newCollection = result.data?.newCollection as TCollectionListItem;
				originalCollectionPage.update((collections) => {
					if (collections.find((collection) => collection.id === newCollection.id))
						return collections;

					const updatedCollections = [...collections, newCollection];
					const orderBy = $collectionPaginationData?.orderBy ?? 'createdAt';
					const ascending = $collectionPaginationData?.ascending ?? false;

					updatedCollections.sort((a, b) => {
						const aTime = a[orderBy].getTime();
						const bTime = b[orderBy].getTime();

						if (orderBy === 'createdAt') {
							return ascending ? aTime - bTime : bTime - aTime;
						}
						if (orderBy === 'updatedAt') {
							return ascending ? aTime - bTime : bTime - aTime;
						}

						return 0;
					});

					return updatedCollections;
				});
				collectionPage.set($originalCollectionPage);
				userCollections.update((collections) => [newCollection, ...collections]);
			} else if (result.type === 'failure') {
				toast.push(
					'An unexpected error occured while creating the collection',
					FAILURE_TOAST_OPTIONS,
				);
			}
		};
	}}
	method="POST"
	enctype="multipart/form-data"
	class="mb-6"
>
	<div class="mb-6">
		<Label for="title" class="mb-2 block ">
			Title (max of {$applicationConfiguration.maximumCollectionTitleLength} characters):
		</Label>
		<Input
			name="title"
			bind:value={title}
			maxlength={$applicationConfiguration.maximumCollectionTitleLength}
			required
			placeholder="Enter a title"
		/>
		<p class="mt-2 text-right leading-none dark:text-gray-400">
			{title.length}/{$applicationConfiguration.maximumCollectionTitleLength}
		</p>
	</div>
	<div class="mb-6">
		<Label for="description" class="mb-2 ">
			Description (max of {$applicationConfiguration.maximumCollectionDescriptionLength} characters):
		</Label>
		<Textarea
			placeholder="Enter a description"
			maxlength={$applicationConfiguration.maximumCollectionDescriptionLength}
			rows={4}
			name="description"
			bind:value={description}
			class="w-full"
		/>
		<p class="mt-2 text-right leading-none dark:text-gray-400">
			{description.length}/{$applicationConfiguration.maximumCollectionDescriptionLength}
		</p>
	</div>

	<div class="mb-6">
		<Checkbox class="" bind:checked={isNsfw}>Is NSFW?</Checkbox>
		<Input type="hidden" value={isNsfw.toString()} name="isNsfw" />
	</div>

	<div class="mb-6">
		<Label for="collectionThumbnail" class="mb-2 ">
			Collection Thumbnnail (maximum image size is {$applicationConfiguration.maximumCollectionThumbnailSizeMb}
			MB)
		</Label>
		<Fileupload
			onchange={onFileChange}
			accept={FILE_IMAGE_ACCEPT.join(',')}
			name="collectionThumbnail"
		/>
	</div>

	{#if thumbnailLoading}
		<ImagePlaceholder imgOnly class="mt-8 mb-8" />
	{:else if thumbnailBase64.length > 0 && thumbnailFile !== undefined}
		<Img
			src={thumbnailBase64}
			class="m-auto mt-3 mb-3 block object-cover !w-[{COLLECTION_THUMBNAIL_WIDTH}px] !h-[{COLLECTION_THUMBNAIL_HEIGHT}px]"
			alt="collection thumbnial preview of {thumbnailFile?.name}"
		/>
	{/if}

	<Button
		disabled={createCollectionSubmitDisabled}
		type="submit"
		class="w-full {thumbnailFile !== null && 'mt-5 mb-10'} {createCollectionSubmitDisabled
			? ''
			: 'opacity-100!'}"
	>
		<CalendarEditSolid class="me-2.5 h-3.5 w-3.5 text-white" /> Create collection
	</Button>
</form>
