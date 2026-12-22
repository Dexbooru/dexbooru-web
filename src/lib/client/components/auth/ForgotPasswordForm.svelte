<script lang="ts">
	import { enhance } from '$app/forms';
	import { FAILURE_TOAST_OPTIONS, SUCCESS_TOAST_OPTIONS } from '#lib/client/constants/toasts.ts';
	import { EMAIL_REGEX } from '#lib/shared/constants/auth.ts';
	import { toast } from '@zerodevx/svelte-toast';
	import Button from 'flowbite-svelte/Button.svelte';
	import Card from 'flowbite-svelte/Card.svelte';
	import Input from 'flowbite-svelte/Input.svelte';
	import Label from 'flowbite-svelte/Label.svelte';

	let email: string = $state('');
	let forgotPasswordEmailSending = $state(false);
	const forgotPasswordButtonDisabled = $derived(
		!EMAIL_REGEX.test(email) || forgotPasswordEmailSending,
	);
</script>

<Card class="mx-3 mt-20 w-full max-w-md p-5">
	<h3 class="mb-5 text-center text-xl font-medium text-gray-900 dark:text-white">
		Account Recovery
	</h3>
	<div class="mb-3 flex-col space-y-1">
		<p class="text-left text-sm text-gray-600 dark:text-gray-400">
			Enter the email address associated with your Dexbooru account.
		</p>
		<p class="text-left text-sm text-gray-600 dark:text-gray-400">
			We will send a password recovery email to your inbox.
		</p>
	</div>

	<form
		use:enhance={() => {
			forgotPasswordEmailSending = true;

			return async ({ result }) => {
				forgotPasswordEmailSending = false;
				if (result.type === 'success') {
					toast.push(
						'A password recovery email has been sent to your inbox!',
						SUCCESS_TOAST_OPTIONS,
					);
				} else {
					toast.push(
						'An unexpected error occured while sending the account recovery email!',
						FAILURE_TOAST_OPTIONS,
					);
				}
			};
		}}
		method="POST"
		class="flex flex-col space-y-6"
		onsubmit={(event) => {
			if (forgotPasswordButtonDisabled) event.preventDefault();
		}}
	>
		<Label class="space-y-2">
			<span>Email</span>
			<Input
				class="mt-1"
				autofocus
				bind:value={email}
				type="email"
				name="email"
				placeholder="Your email"
				required
			/>
		</Label>

		<Button
			disabled={forgotPasswordButtonDisabled}
			type="submit"
			class="w-full {forgotPasswordButtonDisabled ? '' : 'opacity-100!'}"
		>
			Send Recovery Email
		</Button>
	</form>
</Card>
