<script lang="ts">
	import { page } from '$app/state';
	import type { Artist, Tag } from '#generated/prisma/browser.ts';
	import { getLabelMetadata } from '#lib/client/api/labels.ts';
	import { LABEL_METADATA_MODAL_NAME } from '#lib/client/constants/layout.ts';
	import { FAILURE_TOAST_OPTIONS } from '#lib/client/constants/toasts.ts';
	import { readApiJson } from '#lib/client/helpers/apiJson.ts';
	import { getActiveModal } from '#lib/client/helpers/context.ts';
	import type { TApiResponse } from '#lib/shared/types/api.ts';
	import { toast } from '@zerodevx/svelte-toast';
	import Modal from 'flowbite-svelte/Modal.svelte';
	import Spinner from 'flowbite-svelte/Spinner.svelte';
	import TabItem from 'flowbite-svelte/TabItem.svelte';
	import Tabs from 'flowbite-svelte/Tabs.svelte';
	import { onMount } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import LabelEditForm from './LabelEditForm.svelte';
	import LabelPresentation from './LabelPresentation.svelte';

	let labelType = $state<'tag' | 'artist'>();
	let labelName = $state<string>('');
	let loadingLabelMetadata = $state(false);
	let metadata = $state<Tag & Artist>();

	const activeModal = getActiveModal();
	const labelCache = new SvelteMap<string, Tag & Artist>();

	const fetchLabelMetadata = async () => {
		if (!labelName || !labelType) return;
		if (labelCache.has(`${labelType}-${labelName}`)) {
			metadata = labelCache.get(`${labelType}-${labelName}`)!;
			return;
		}

		loadingLabelMetadata = true;

		const response = await getLabelMetadata(labelType, labelName);
		if (response.ok) {
			const responseData = await readApiJson<TApiResponse<Tag & Artist>>(response);
			metadata = responseData.data;
			labelCache.set(`${labelType}-${labelName}`, metadata);
		} else {
			toast.push(
				`An unexpected error occured while fetching the ${labelType} metadata`,
				FAILURE_TOAST_OPTIONS,
			);
		}

		loadingLabelMetadata = false;
	};

	const activeModalUnsubscribe = activeModal.subscribe((modal) => {
		if (modal.focusedModalName === LABEL_METADATA_MODAL_NAME) {
			const modalData = modal.modalData as { labelType: 'tag' | 'artist' };
			labelType = modalData.labelType;
			labelName = page.params.name ?? '';
			fetchLabelMetadata();
		}
	});

	onMount(() => {
		return () => {
			activeModalUnsubscribe();
		};
	});
</script>

<Modal
	title="Metadata for the {labelType} called: {labelName}"
	open={$activeModal.isOpen && $activeModal.focusedModalName === LABEL_METADATA_MODAL_NAME}
	onclose={() => activeModal.set({ isOpen: false, focusedModalName: null })}
	size="sm"
	outsideclose
	class="m-6 max-h-[calc(100dvh-3rem)] w-[calc(100%-3rem)]! max-w-lg sm:m-auto"
	classes={{
		header: 'gap-3 px-5 py-4 text-base leading-snug break-words sm:px-6 sm:text-xl',
		body: 'px-5 py-4 sm:px-6',
	}}
>
	{#if loadingLabelMetadata}
		<Spinner class="mr-auto ml-auto block" size="10" />
	{/if}

	<Tabs class="m-0" style="underline">
		<TabItem open title="Details">
			<LabelPresentation {labelType} {metadata} />
		</TabItem>
		<TabItem title="Edit">
			<LabelEditForm
				{labelType}
				{metadata}
				updateMetadata={(updatedMetadata) => {
					metadata = updatedMetadata;
					labelCache.set(`${labelType}-${labelName}`, metadata);
				}}
			/>
		</TabItem>
	</Tabs>
</Modal>
