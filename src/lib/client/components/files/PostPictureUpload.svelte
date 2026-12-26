<script lang="ts">
	import { IMAGE_PREVIEW_MODAL_NAME } from '#lib/client/constants/layout.ts';
	import { FAILURE_TOAST_OPTIONS } from '#lib/client/constants/toasts.ts';
	import { getActiveModal, getApplicationConfiguration } from '#lib/client/helpers/context.ts';
	import { createUploadPreviews, type TUploadFilePreview } from '#lib/client/helpers/media.ts';
	import { FILE_IMAGE_ACCEPT } from '#lib/shared/constants/images.ts';
	import { FILE_POST_MEDIA_ACCEPT } from '#lib/shared/constants/media.ts';
	import { isFileImage } from '#lib/shared/helpers/images.ts';
	import { getPostMediaFileError } from '#lib/shared/helpers/media.ts';
	import { toast } from '@zerodevx/svelte-toast';
	import Button from 'flowbite-svelte/Button.svelte';
	import Fileupload from 'flowbite-svelte/Fileupload.svelte';
	import Label from 'flowbite-svelte/Label.svelte';
	import P from 'flowbite-svelte/P.svelte';
	import Spinner from 'flowbite-svelte/Spinner.svelte';
	import { onMount } from 'svelte';

	type Props = {
		maximumImagesAllowed?: number;
		allowVideos?: boolean;
		images?: TUploadFilePreview[];
		loadingPictures?: boolean;
	};

	let {
		images = $bindable([]),
		loadingPictures = $bindable(false),
		maximumImagesAllowed,
		allowVideos = false,
	}: Props = $props();

	const activeModal = getActiveModal();
	const applicationConfiguration = getApplicationConfiguration();
	const maximumFiles = $derived(
		maximumImagesAllowed ?? $applicationConfiguration.maximumImagesPerPost,
	);

	const videosEnabled = $derived(allowVideos && $applicationConfiguration.allowVideoUploads);

	const resetFileUploadState = (
		target: HTMLInputElement,
		startedChangingFiles: boolean = false,
	) => {
		images = [];
		loadingPictures = false;
		target.files = null;
		if (!startedChangingFiles) {
			target.value = '';
		}
	};

	const onFileChange = async (event: Event) => {
		const target = event.target as HTMLInputElement;
		const files = Array.from(target.files ?? []);
		resetFileUploadState(target, true);

		loadingPictures = true;

		if (!files) {
			toast.push('Unable to process the selected file(s)', FAILURE_TOAST_OPTIONS);
			resetFileUploadState(target);
			return;
		}

		if (files.length === 0) {
			toast.push('There were no files selected!', FAILURE_TOAST_OPTIONS);
			resetFileUploadState(target);
			return;
		}

		if (files.length > maximumFiles) {
			toast.push(`Cannot upload more than ${maximumFiles} files`, FAILURE_TOAST_OPTIONS);
			resetFileUploadState(target);
			return;
		}

		if (!videosEnabled && files.some((file) => !isFileImage(file))) {
			toast.push('Only image files can be added here', FAILURE_TOAST_OPTIONS);
			resetFileUploadState(target);
			return;
		}

		const fileError = files
			.map((file) => getPostMediaFileError(file, $applicationConfiguration))
			.find((error) => error !== null);
		if (fileError) {
			toast.push(fileError, FAILURE_TOAST_OPTIONS);
			resetFileUploadState(target);
			return;
		}

		const { errors, previews } = await createUploadPreviews(
			files,
			$applicationConfiguration.maximumVideoDurationSeconds,
		);
		if (errors.length > 0) {
			toast.push(errors.join(', '), FAILURE_TOAST_OPTIONS);
			resetFileUploadState(target);
			return;
		}

		images = previews;
		loadingPictures = false;
	};

	onMount(() => {
		const postPicturesInput = document.querySelector(
			'#postPicturesInput',
		) as HTMLInputElement | null;
		if (postPicturesInput) {
			postPicturesInput.value = '';
			postPicturesInput.files = null;
		}
	});
</script>

<Label class="space-y-2 ">
	<span>
		{#if videosEnabled}
			Upload up to {maximumFiles} files. Images can be up to {$applicationConfiguration.maximumPostImageUploadSizeMb}
			MB, and MP4 videos up to {$applicationConfiguration.maximumVideoUploadSizeMb} MB and
			{$applicationConfiguration.maximumVideoDurationSeconds} seconds long:
		{:else}
			Upload up to {maximumFiles} images, each of which should not exceed {$applicationConfiguration.maximumPostImageUploadSizeMb}
			MB:
		{/if}
	</span>
	<Fileupload
		id="postPicturesInput"
		name="postPictures"
		accept={(videosEnabled ? FILE_POST_MEDIA_ACCEPT : FILE_IMAGE_ACCEPT).join(',')}
		multiple
		onchange={onFileChange}
	/>
</Label>

{#if loadingPictures}
	<Spinner class="mr-auto ml-auto block" size="10" />
{:else if images.length > 0}
	<P size="2xl" class="mt-5 text-center">{videosEnabled ? 'Files' : 'Images'} Preview</P>
	<div class="flex flex-wrap space-x-3">
		{#each images as { id, imageBase64, file } (id)}
			{#if isFileImage(file)}
				<Button
					color="alternative"
					class="h-[200px] w-[200px] bg-cover bg-center bg-no-repeat"
					style="background-image: url({imageBase64});"
					onclick={() =>
						activeModal.set({
							isOpen: true,
							focusedModalName: IMAGE_PREVIEW_MODAL_NAME,
							modalData: { imageBase64, imageFile: file },
						})}
				/>
			{:else}
				<div
					class="flex h-[200px] w-[200px] items-end overflow-hidden rounded-lg border border-gray-200 bg-gray-100 bg-cover bg-center bg-no-repeat dark:border-gray-600 dark:bg-gray-700"
					style={imageBase64 ? `background-image: url(${imageBase64});` : undefined}
				>
					<span class="w-full truncate bg-black/60 px-2 py-1 text-xs text-white" title={file.name}>
						Video: {file.name}
					</span>
				</div>
			{/if}
		{/each}
	</div>
{/if}
