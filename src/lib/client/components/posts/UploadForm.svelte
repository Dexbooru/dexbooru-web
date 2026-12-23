<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { fetchTagRatingPredictionForTags } from '#lib/client/api/mlApi.ts';
	import { checkDuplicatePosts } from '#lib/client/api/posts.ts';
	import DescriptionSection from '#lib/client/components/posts/upload/DescriptionSection.svelte';
	import LabelSection from '#lib/client/components/posts/upload/LabelSection.svelte';
	import PostSourceSection from '#lib/client/components/posts/upload/PostSourceSection.svelte';
	import RatingEstimate from '#lib/client/components/posts/upload/RatingEstimate.svelte';
	import SourceLinkSection from '#lib/client/components/posts/upload/SourceLinkSection.svelte';
	import SourceSuggestions from '#lib/client/components/posts/upload/SourceSuggestions.svelte';
	import UploadStatusModal from '#lib/client/components/posts/upload/UploadStatusModal.svelte';
	import { FAILURE_TOAST_OPTIONS, SUCCESS_TOAST_OPTIONS } from '#lib/client/constants/toasts.ts';
	import { readApiJson } from '#lib/client/helpers/apiJson.ts';
	import { getAuthenticatedUser } from '#lib/client/helpers/context.ts';
	import type { TApiResponse } from '#lib/shared/types/api.ts';
	import { clearPostDraft, loadPostDraft, savePostDraft } from '#lib/client/helpers/drafts.ts';
	import { calculateHash } from '#lib/client/helpers/hashing.ts';
	import { filesToBase64Strings } from '#lib/client/helpers/images.ts';
	import {
		MAXIMUM_IMAGES_PER_POST,
		MAXIMUM_POST_IMAGE_UPLOAD_SIZE_MB,
	} from '#lib/shared/constants/images.ts';
	import { isFileImage, isFileImageSmall } from '#lib/shared/helpers/images.ts';
	import { isLabelAppropriate } from '#lib/shared/helpers/labels.ts';
	import { isExplicitTagRating, isNsfwTagRating } from '#lib/shared/helpers/tagRating.ts';
	import type { TagRatingPredictionResponse } from '#lib/shared/types/tagRating.ts';
	import type { TPostDuplicate } from '#lib/shared/types/posts.ts';
	import type { TPostSourceFields, TPostSourceType } from '#lib/shared/types/sauceNao.ts';
	import { toast } from '@zerodevx/svelte-toast';
	import EnvelopeSolid from 'flowbite-svelte-icons/EnvelopeSolid.svelte';
	import ExclamationCircleSolid from 'flowbite-svelte-icons/ExclamationCircleSolid.svelte';
	import Alert from 'flowbite-svelte/Alert.svelte';
	import Button from 'flowbite-svelte/Button.svelte';
	import Card from 'flowbite-svelte/Card.svelte';
	import Checkbox from 'flowbite-svelte/Checkbox.svelte';
	import Heading from 'flowbite-svelte/Heading.svelte';
	import Input from 'flowbite-svelte/Input.svelte';
	import { onDestroy, onMount, untrack } from 'svelte';
	import type { ActionData } from '../../../../routes/posts/upload/$types';
	import PostPictureUpload from '../files/PostPictureUpload.svelte';

	type Props = {
		form: ActionData;
	};

	let { form }: Props = $props();

	const user = getAuthenticatedUser();
	let isNsfw = $state(false);
	let tags = $state<string[]>([]);
	let artists = $state<string[]>([]);
	let description = $state('');
	let sourceLink = $state('');
	let characterName = $state('');
	let sourceTitle = $state('');
	let sourceType = $state<TPostSourceType | ''>('');
	let detectedSource = $state<TPostSourceFields | null>(null);
	let hasLoaded = $state(false);
	let shouldShowDraftToast = true;

	let postImages: {
		id: string;
		imageBase64: string;
		file: File;
	}[] = $state([]);
	let loadingPostPictures = $state(false);
	let statusMessage = $state('Uploading post... Please wait.');
	let showStatusModal = $state(false);
	let uploadFailed = $state(false);
	let eventSource: EventSource | null = null;
	let duplicates = $state<TPostDuplicate[]>([]);
	let forceUpload = $state(false);

	let tagRatingPrediction = $state<TagRatingPredictionResponse | null>(null);
	let tagRatingLoading = $state(false);
	let tagRatingSeq = 0;

	const nsfwLockedByExplicitPrediction = $derived(
		tagRatingPrediction !== null && isExplicitTagRating(tagRatingPrediction.predicted_class),
	);

	$effect(() => {
		const snapshot = [...tags];
		if (snapshot.length === 0) {
			tagRatingPrediction = null;
			tagRatingLoading = false;
			return;
		}

		const ac = new AbortController();
		const seq = ++tagRatingSeq;
		tagRatingLoading = true;

		void fetchTagRatingPredictionForTags(snapshot, { signal: ac.signal })
			.then((data) => {
				if (seq !== tagRatingSeq) return;
				tagRatingPrediction = data;
				if (data && isNsfwTagRating(data.predicted_class)) {
					isNsfw = true;
				}
			})
			.finally(() => {
				if (seq === tagRatingSeq) {
					tagRatingLoading = false;
				}
			});

		return () => {
			ac.abort();
		};
	});

	$effect(() => {
		const check = async () => {
			if (postImages.length > 0) {
				const hashes = await Promise.all(postImages.map((img) => calculateHash(img.file)));
				const response = await checkDuplicatePosts(hashes);
				if (response.ok) {
					const data =
						await readApiJson<TApiResponse<{ duplicatePosts: TPostDuplicate[] }>>(response);
					untrack(() => {
						duplicates = data.data.duplicatePosts;
					});
				}
			} else {
				untrack(() => {
					duplicates = [];
					forceUpload = false;
				});
			}
		};
		check();
	});

	$effect(() => {
		if (form) {
			untrack(() => {
				const explicitLocked =
					tagRatingPrediction !== null && isExplicitTagRating(tagRatingPrediction.predicted_class);
				if (!explicitLocked) {
					isNsfw = form.isNsfw ?? false;
				}
				tags = form.tags || [];
				artists = form.artists || [];
				description = form.description || '';
				sourceLink = form.sourceLink || '';
				characterName = form.characterName || '';
				sourceTitle = form.sourceTitle || '';
				sourceType = form.sourceType || '';
			});
		}
	});

	$effect(() => {
		if (!hasLoaded) return;

		const currentDraft = {
			isNsfw,
			tags,
			artists,
			description,
			sourceLink,
			characterName,
			sourceTitle,
			sourceType,
		};
		const isEmpty =
			!isNsfw &&
			tags.length === 0 &&
			artists.length === 0 &&
			description === '' &&
			sourceLink === '' &&
			characterName === '' &&
			sourceTitle === '' &&
			sourceType === '';

		if (isEmpty) {
			clearPostDraft();
		} else {
			savePostDraft(currentDraft);
		}
	});

	const hasDraft = $derived(
		isNsfw ||
			tags.length > 0 ||
			artists.length > 0 ||
			description !== '' ||
			sourceLink !== '' ||
			characterName !== '' ||
			sourceTitle !== '' ||
			sourceType !== '',
	);

	const isEmailVerified = $derived($user?.emailVerified ?? false);

	const uploadButtonDisabled = $derived.by(() => {
		const isValidForm =
			isEmailVerified &&
			!loadingPostPictures &&
			description.length > 0 &&
			sourceLink.length > 0 &&
			isLabelAppropriate(description, 'postDescription') &&
			tags.length > 0 &&
			artists.length > 0 &&
			postImages.length > 0 &&
			!tags.some((tag) => !isLabelAppropriate(tag, 'tag')) &&
			!artists.some((artist) => !isLabelAppropriate(artist, 'artist')) &&
			!postImages.some(
				(postImage) => !isFileImage(postImage.file) || !isFileImageSmall(postImage.file, 'post'),
			);
		return !isValidForm;
	});

	const closeUploadEventSource = () => {
		if (eventSource) {
			eventSource.close();
			eventSource = null;
		}
	};

	const dismissStatusModal = () => {
		showStatusModal = false;
		uploadFailed = false;
	};

	const handleSubmit: SubmitFunction = ({ formData }) => {
		uploadFailed = false;
		showStatusModal = true;
		statusMessage = 'Uploading post... Please wait.';

		const uploadId = crypto.randomUUID();
		formData.append('uploadId', uploadId);
		formData.append('ignoreDuplicates', forceUpload.toString());

		formData.delete('postPictures');
		postImages.forEach(({ file }) => {
			formData.append('postPictures', file);
		});

		eventSource = new EventSource(`/api/events/upload-status/${uploadId}`);
		eventSource.onmessage = (event) => {
			statusMessage = event.data;
		};
		eventSource.addEventListener('failed', (event) => {
			statusMessage = (event as MessageEvent).data;
			uploadFailed = true;
		});
		eventSource.onerror = () => {
			closeUploadEventSource();
		};

		return async ({ result, update }) => {
			closeUploadEventSource();

			if (result.type === 'failure') {
				const reason = result.data?.reason as string | undefined;
				const serverDuplicates = result.data?.duplicatePosts as TPostDuplicate[] | undefined;

				if (serverDuplicates && serverDuplicates.length > 0) {
					duplicates = serverDuplicates;
					showStatusModal = false;
					uploadFailed = false;
					toast.push('Duplicates detected on server', FAILURE_TOAST_OPTIONS);
				} else if (reason) {
					statusMessage = reason;
					uploadFailed = true;
					showStatusModal = true;
					toast.push(reason, FAILURE_TOAST_OPTIONS);
				} else {
					showStatusModal = uploadFailed;
				}
			} else if (result.type === 'redirect') {
				shouldShowDraftToast = false;
				clearPostDraft();
				showStatusModal = false;
				uploadFailed = false;
			} else {
				showStatusModal = uploadFailed;
			}
			await update();
		};
	};

	onMount(() => {
		if (form) {
			isNsfw = form.isNsfw ?? false;
			tags = form.tags || [];
			artists = form.artists || [];
			description = form.description || '';
			sourceLink = form.sourceLink || '';
			characterName = form.characterName || '';
			sourceTitle = form.sourceTitle || '';
			sourceType = form.sourceType || '';
		} else {
			const draft = loadPostDraft();
			if (draft) {
				isNsfw = draft.isNsfw;
				tags = draft.tags;
				artists = draft.artists;
				description = draft.description;
				sourceLink = draft.sourceLink;
				characterName = draft.characterName;
				sourceTitle = draft.sourceTitle;
				sourceType = draft.sourceType;
			}
		}
		hasLoaded = true;

		if (form?.reason) {
			toast.push(form.reason, FAILURE_TOAST_OPTIONS);
		}

		return () => {
			if (hasDraft && shouldShowDraftToast) {
				toast.push('Post draft saved locally', SUCCESS_TOAST_OPTIONS);
			}
		};
	});

	onDestroy(() => {
		if (eventSource) {
			eventSource.close();
		}
	});

	const handleClearDraft = () => {
		clearPostDraft();
		isNsfw = false;
		tags = [];
		artists = [];
		description = '';
		sourceLink = '';
		characterName = '';
		sourceTitle = '';
		sourceType = '';
		detectedSource = null;
		postImages = [];
	};

	const handlePaste = async (event: ClipboardEvent) => {
		const items = event.clipboardData?.items;
		if (!items) return;

		const pastedFiles: File[] = [];
		for (let i = 0; i < items.length; i++) {
			if (items[i]?.type.startsWith('image/')) {
				const blob = items[i]?.getAsFile() ?? null;
				if (blob) {
					const file = new File(
						[blob],
						`pasted-image-${Date.now()}-${i}.${blob.type.split('/')[1]}`,
						{
							type: blob.type,
						},
					);
					pastedFiles.push(file);
				}
			}
		}

		if (pastedFiles.length === 0) return;

		for (const file of pastedFiles) {
			if (file.size === 0) {
				toast.push('At least one of the files contained empty data', FAILURE_TOAST_OPTIONS);
				return;
			}

			if (!isFileImageSmall(file, 'post')) {
				toast.push(
					`At least one of the image files exceeded the maximum upload size of ${MAXIMUM_POST_IMAGE_UPLOAD_SIZE_MB} MB`,
					FAILURE_TOAST_OPTIONS,
				);
				return;
			}

			if (!isFileImage(file)) {
				toast.push(
					'At least one of the image files was not a proper image format',
					FAILURE_TOAST_OPTIONS,
				);
				return;
			}
		}

		loadingPostPictures = true;
		const { failedFiles, results } = await filesToBase64Strings(pastedFiles);
		if (failedFiles.length > 0) {
			toast.push(failedFiles.join(', '), FAILURE_TOAST_OPTIONS);
		} else {
			const uniqueResults = results
				.filter(
					(img, index, self) => index === self.findIndex((t) => t.imageBase64 === img.imageBase64),
				)
				.filter((newImg) => !postImages.some((oldImg) => oldImg.imageBase64 === newImg.imageBase64))
				.map((img) => ({ ...img, id: crypto.randomUUID() }));

			if (uniqueResults.length === 0) {
				toast.push('The images you are trying to paste are already added', FAILURE_TOAST_OPTIONS);
				loadingPostPictures = false;
				return;
			}

			const totalCount = postImages.length + uniqueResults.length;
			if (totalCount > MAXIMUM_IMAGES_PER_POST) {
				toast.push(
					`Cannot upload more than ${MAXIMUM_IMAGES_PER_POST} files per post`,
					FAILURE_TOAST_OPTIONS,
				);
				loadingPostPictures = false;
				return;
			}

			postImages = [...postImages, ...uniqueResults];
		}
		loadingPostPictures = false;
	};
</script>

<main class="flex justify-center px-4 sm:px-6 lg:px-8" onpaste={handlePaste}>
	{#if !isEmailVerified}
		<div
			class="mt-12 flex w-full max-w-md flex-col items-center justify-center rounded-lg border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800"
		>
			<div class="flex flex-col items-center gap-3 text-center">
				<div class="flex items-center gap-2">
					<EnvelopeSolid class="h-6 w-6 shrink-0 text-gray-500 dark:text-gray-400" />
					<span class="text-lg font-medium text-gray-900 dark:text-white">
						Email verification required
					</span>
				</div>
				<p class="text-gray-600 dark:text-gray-400">
					You must verify your email before uploading posts. Check your inbox for the verification
					link we sent when you signed up.
				</p>
				<a
					href="/profile/settings?tab=personal"
					class="bg-primary-700 hover:bg-primary-800 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800 inline-flex items-center rounded-lg px-4 py-2 text-sm font-medium text-white focus:ring-4 focus:outline-none"
				>
					Verify in Settings
				</a>
			</div>
		</div>
	{:else}
		<Card size="lg" class="mt-3 mb-3 w-full max-w-3xl space-y-2 p-6 shadow-lg">
			<div class="mb-5 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
				<Heading class="mt-2 text-center">Upload a post!</Heading>
				{#if hasDraft}
					<Button color="red" size="xs" onclick={handleClearDraft}>Clear Draft</Button>
				{/if}
			</div>

			{#if duplicates.length > 0}
				<Alert color="red" class="mb-4">
					<div class="flex items-center gap-2">
						<ExclamationCircleSolid class="h-5 w-5" />
						<span class="font-medium">
							{duplicates.length} potential duplicate post{duplicates.length > 1 ? 's' : ''} detected!
						</span>
					</div>
					<ul class="mt-2 ml-7 space-y-3">
						{#each duplicates as duplicate (duplicate.id)}
							<li class="flex items-center gap-3">
								{#if duplicate.imageUrls?.[0]}
									<img
										src={duplicate.imageUrls[0]}
										alt="Duplicate preview"
										class="h-12 w-12 rounded border border-yellow-300 object-cover"
									/>
								{/if}
								<a
									href="/posts/{duplicate.id}"
									target="_blank"
									class="hover:text-primary-600 text-sm underline"
								>
									{duplicate.description || `Post ID: ${duplicate.id.slice(0, 8)}`}
								</a>
							</li>
						{/each}
					</ul>
					<div class="mt-4 ml-7 text-gray-500 dark:text-gray-600">
						<Checkbox bind:checked={forceUpload}>I want to upload this anyway</Checkbox>
					</div>
				</Alert>
			{/if}

			<form
				id="upload-form"
				method="POST"
				class="flex flex-col justify-center"
				enctype="multipart/form-data"
				use:enhance={handleSubmit}
				onsubmit={(event) => {
					if (uploadButtonDisabled) event.preventDefault();
				}}
			>
				<section class="space-y-2">
					<DescriptionSection bind:description />

					<LabelSection bind:labels={tags} type="tag" />

					<LabelSection bind:labels={artists} type="artist" />

					<SourceLinkSection bind:sourceLink />

					<PostSourceSection bind:characterName bind:sourceTitle bind:sourceType {detectedSource} />

					<PostPictureUpload bind:loadingPictures={loadingPostPictures} bind:images={postImages} />

					<SourceSuggestions
						images={postImages}
						bind:artists
						bind:sourceLink
						bind:characterName
						bind:sourceTitle
						bind:detectedSource
					/>

					<Checkbox class="" bind:checked={isNsfw} disabled={nsfwLockedByExplicitPrediction}>
						Mark post as NSFW?
					</Checkbox>

					<Input type="hidden" name="isNsfw" value={isNsfw.toString()} />

					<RatingEstimate
						loading={tagRatingLoading}
						prediction={tagRatingPrediction}
						hasTags={tags.length > 0}
						nsfwLockedByExplicit={nsfwLockedByExplicitPrediction}
					/>
				</section>

				<Button
					disabled={uploadButtonDisabled}
					color="green"
					type="submit"
					class="mt-5! {uploadButtonDisabled ? '' : 'opacity-100!'}"
				>
					Upload post
				</Button>
			</form>
		</Card>
	{/if}

	<UploadStatusModal
		bind:open={showStatusModal}
		{statusMessage}
		failed={uploadFailed}
		onDismiss={dismissStatusModal}
	/>
</main>
