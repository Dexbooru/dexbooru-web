<script lang="ts">
	import { IMAGE_PREVIEW_MODAL_NAME } from '#lib/client/constants/layout.ts';
	import { FAILURE_TOAST_OPTIONS } from '#lib/client/constants/toasts.ts';
	import { getActiveModal } from '#lib/client/helpers/context.ts';
	import { filesToBase64Strings } from '#lib/client/helpers/images.ts';
	import {
		FILE_IMAGE_ACCEPT,
		MAXIMUM_IMAGES_PER_POST,
		MAXIMUM_POST_IMAGE_UPLOAD_SIZE_MB,
	} from '#lib/shared/constants/images.ts';
	import { isFileImage, isFileImageSmall } from '#lib/shared/helpers/images.ts';
	import { toast } from '@zerodevx/svelte-toast';
	import Button from 'flowbite-svelte/Button.svelte';
	import Fileupload from 'flowbite-svelte/Fileupload.svelte';
	import Label from 'flowbite-svelte/Label.svelte';
	import P from 'flowbite-svelte/P.svelte';
	import Spinner from 'flowbite-svelte/Spinner.svelte';
	import { onMount } from 'svelte';

	type Props = {
		maximumImagesAllowed?: number;
		images?: { id: string; imageBase64: string; file: File }[];
		loadingPictures?: boolean;
	};

	let {
		images = $bindable([]),
		loadingPictures = $bindable(false),
		maximumImagesAllowed = MAXIMUM_IMAGES_PER_POST,
	}: Props = $props();

	const activeModal = getActiveModal();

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
			toast.push('There were no image files selected!', FAILURE_TOAST_OPTIONS);
			resetFileUploadState(target);
			return;
		}

		if (files.length > maximumImagesAllowed) {
			toast.push(
				`Cannot upload more than ${MAXIMUM_IMAGES_PER_POST} files per post`,
				FAILURE_TOAST_OPTIONS,
			);
			resetFileUploadState(target);
			return;
		}

		if (files.find((file) => file.size === 0)) {
			toast.push('At least one of the files contained empty data', FAILURE_TOAST_OPTIONS);
			resetFileUploadState(target);
			return;
		}

		if (files.find((file) => !isFileImageSmall(file, 'post'))) {
			toast.push(
				`At least one of the image files exceeded the maximum upload size of ${MAXIMUM_POST_IMAGE_UPLOAD_SIZE_MB} MB`,
				FAILURE_TOAST_OPTIONS,
			);
			resetFileUploadState(target);
			return;
		}

		if (files.find((file) => !isFileImage(file))) {
			toast.push(
				'At least one of the image files was not a proper image format',
				FAILURE_TOAST_OPTIONS,
			);
			resetFileUploadState(target);
			return;
		}

		const { failedFiles, results } = await filesToBase64Strings(files);
		if (failedFiles.length > 0) {
			toast.push(failedFiles.join(', '), FAILURE_TOAST_OPTIONS);
			resetFileUploadState(target);
			return;
		}

		const uniqueResults = results
			.filter(
				(img, index, self) => index === self.findIndex((t) => t.imageBase64 === img.imageBase64),
			)
			.map((img) => ({ ...img, id: crypto.randomUUID() }));

		images = uniqueResults;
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
		Upload up to {maximumImagesAllowed} images, each of which should not exceed {MAXIMUM_POST_IMAGE_UPLOAD_SIZE_MB}
		MB:
	</span>
	<Fileupload
		id="postPicturesInput"
		name="postPictures"
		accept={FILE_IMAGE_ACCEPT.join(',')}
		multiple
		onchange={onFileChange}
	/>
</Label>

{#if loadingPictures}
	<Spinner class="mr-auto ml-auto block" size="10" />
{:else if images.length > 0}
	<P size="2xl" class="mt-5 text-center">Images Preview</P>
	<div class="flex flex-wrap space-x-3">
		{#each images as { id, imageBase64, file } (id)}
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
		{/each}
	</div>
{/if}
