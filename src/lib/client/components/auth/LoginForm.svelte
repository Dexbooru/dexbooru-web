<script lang="ts">
	import { page } from '$app/state';
	import { SUCCESS_TOAST_OPTIONS } from '#lib/client/constants/toasts.ts';
	import { toast } from '@zerodevx/svelte-toast';
	import EyeOutline from 'flowbite-svelte-icons/EyeOutline.svelte';
	import EyeSlashOutline from 'flowbite-svelte-icons/EyeSlashOutline.svelte';
	import Alert from 'flowbite-svelte/Alert.svelte';
	import Button from 'flowbite-svelte/Button.svelte';
	import Card from 'flowbite-svelte/Card.svelte';
	import Checkbox from 'flowbite-svelte/Checkbox.svelte';
	import Input from 'flowbite-svelte/Input.svelte';
	import Label from 'flowbite-svelte/Label.svelte';
	import { onMount } from 'svelte';
	import type { ActionData } from '../../../../routes/login/$types';
	import OauthLinks from './OauthLinks.svelte';

	type Props = {
		form: ActionData;
		googleAuthorizationUrl: string;
		discordAuthorizationUrl: string;
		githubAuthorizationUrl: string;
	};

	let { form, googleAuthorizationUrl, discordAuthorizationUrl, githubAuthorizationUrl }: Props =
		$props();

	let showPassword = $state(false);

	const loginErrorReason: string | undefined = $derived(form?.reason);

	let username = $state('');
	let password = $state('');
	let rememberMe = $state(false);
	const loginFormButtonDisabled = $derived(!(username.length > 0 && password.length > 0));

	$effect(() => {
		const formUsername = form?.username;
		if (formUsername !== undefined) username = formUsername;
	});

	onMount(() => {
		const passwordReset = page.url.searchParams.get('passwordReset');
		if (passwordReset === 'true') {
			toast.push(
				'Your password was updated successfully! Try logging in now',
				SUCCESS_TOAST_OPTIONS,
			);
		}
	});
</script>

<Card class="mx-3 mt-4 mb-2 w-full max-w-md p-6 shadow-lg">
	<form
		class="flex flex-col space-y-6"
		method="POST"
		onsubmit={(event) => {
			if (loginFormButtonDisabled) event.preventDefault();
		}}
	>
		<h3 class="text-center text-xl font-medium text-gray-900 dark:text-white">
			Login to Dexbooru!
		</h3>
		<Label class="space-y-2">
			<span>Username</span>
			<Input
				bind:value={username}
				type="text"
				name="username"
				placeholder="dexboorulover1234"
				required
			/>
		</Label>
		<Label class="space-y-2">
			<span>Your password</span>
			<div class="relative">
				<Input
					bind:value={password}
					type={showPassword ? 'text' : 'password'}
					name="password"
					placeholder="•••••"
					required
				/>
				{#if showPassword}
					<EyeSlashOutline
						class="absolute top-3 right-3 cursor-pointer text-gray-400 dark:text-gray-500"
						onclick={() => (showPassword = false)}
					/>
				{:else}
					<EyeOutline
						class="absolute top-3 right-3 cursor-pointer text-gray-400 dark:text-gray-500"
						onclick={() => (showPassword = true)}
					/>
				{/if}
			</div>
		</Label>
		<div class="flex items-start">
			<Checkbox bind:checked={rememberMe}>Remember me</Checkbox>
			<Input type="hidden" name="rememberMe" value={rememberMe.toString()} />
		</div>
		<Input type="hidden" name="redirectTo" value={page.url.searchParams.get('redirectTo') ?? ''} />
		<Button
			disabled={loginFormButtonDisabled}
			type="submit"
			class="w-full {loginFormButtonDisabled ? '' : 'opacity-100!'}"
		>
			Log in
		</Button>

		<OauthLinks
			{discordAuthorizationUrl}
			{googleAuthorizationUrl}
			{githubAuthorizationUrl}
			location="login"
		/>

		{#if loginErrorReason}
			<Alert color="red">
				<span class="font-medium">Login error!</span>
				{loginErrorReason}
			</Alert>
		{/if}
		<div class="flex-col space-y-1">
			<div class="text-sm font-medium text-gray-500 dark:text-gray-300">
				Not registered? <a
					href="/register"
					class="text-primary-700 dark:text-primary-500 hover:underline"
				>
					Create account
				</a>
			</div>
			<div class="text-sm font-medium text-gray-500 dark:text-gray-300">
				Having trouble logging in? <a
					href="/forgot-password"
					class="text-primary-700 dark:text-primary-500 hover:underline"
				>
					Forgot password
				</a>
			</div>
		</div>
	</form>
</Card>
