<script lang="ts">
	import { enhance } from '$app/forms';
	import { FAILURE_TOAST_OPTIONS, SUCCESS_TOAST_OPTIONS } from '#lib/client/constants/toasts.ts';
	import { getAuthenticatedUser } from '#lib/client/helpers/context.ts';
	import { isFileImage, isFileImageSmall } from '#lib/shared/helpers/images.ts';
	import { toast } from '@zerodevx/svelte-toast';
	import Button from 'flowbite-svelte/Button.svelte';
	import Card from 'flowbite-svelte/Card.svelte';
	import Checkbox from 'flowbite-svelte/Checkbox.svelte';
	import Input from 'flowbite-svelte/Input.svelte';

	import ProfilePictureUpload from '../files/ProfilePictureUpload.svelte';

	const user = getAuthenticatedUser();

	let profilePictureChanging: boolean = $state(false);
	let profilePictureFile: File | null = $state(null);
	let removeProfilePicture = $state(false);
	let changeProfileButtonDisabled = $derived.by(() => {
		if (removeProfilePicture) {
			return false;
		}
		return (
			profilePictureFile === null ||
			(profilePictureFile !== null &&
				!isFileImage(profilePictureFile) &&
				!isFileImageSmall(profilePictureFile, 'profilePicture'))
		);
	});
	const changeProfileSubmitDisabled = $derived(
		changeProfileButtonDisabled || profilePictureChanging,
	);
	const onRemoveProfileCheckedChange = (event: Event) => {
		const target = event.target as HTMLInputElement;
		const newProfilePictureFileInput = document.getElementById(
			'newProfilePictureInput',
		) as HTMLInputElement;

		if (target.checked) {
			profilePictureFile = null;
			newProfilePictureFileInput.value = '';
		}
	};
</script>

<Card class="p-6 sm:p-8">
	<h3 class="mb-5 text-center text-xl font-medium text-gray-900 dark:text-white">
		Change Profile Picture
	</h3>
	<form
		use:enhance={() => {
			profilePictureChanging = true;

			return async ({ result }) => {
				profilePictureChanging = false;
				if (result.type === 'success') {
					toast.push('The profile picture was updated successfully!', SUCCESS_TOAST_OPTIONS);

					user.update((currentUser) => {
						// @ts-expect-error: TS doesn't know about the data property on result
						const updatedUser = { ...currentUser, ...result.data.data };
						return updatedUser;
					});
				} else {
					toast.push(
						'An error occured while trying to change the profile picture',
						FAILURE_TOAST_OPTIONS,
					);
				}
			};
		}}
		method="POST"
		action="?/profilePicture"
		enctype="multipart/form-data"
		class="flex flex-col space-y-3"
		onsubmit={(event) => {
			if (changeProfileSubmitDisabled) event.preventDefault();
		}}
	>
		<ProfilePictureUpload bind:profilePictureFile isChangingProfilePicture />
		<span class="text-center dark:text-white">------- OR -------</span>
		<Checkbox onchange={onRemoveProfileCheckedChange} bind:checked={removeProfilePicture}>
			Remove Profile Picture
		</Checkbox>
		<Input type="hidden" name="removeProfilePicture" value={removeProfilePicture.toString()} />
		<Button
			disabled={changeProfileSubmitDisabled}
			type="submit"
			class={changeProfileSubmitDisabled ? '' : 'opacity-100!'}
		>
			Change Profile Picture
		</Button>
	</form>
</Card>
