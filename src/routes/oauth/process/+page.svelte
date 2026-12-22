<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { processOauthToken } from '#lib/client/api/oauth.ts';
	import { SESSION_ID_KEY } from '#lib/shared/constants/session.ts';
	import { capitalize } from '#lib/shared/helpers/util.ts';
	import Spinner from 'flowbite-svelte/Spinner.svelte';
	import { onMount } from 'svelte';

	let oauthProcessing = $state(true);
	let hasOauthError = $state(false);

	const applicationName = page.url.searchParams.get('application') ?? '';
	const redirectTo = page.url.searchParams.get('redirectTo') ?? '/';
	const oauthToken = page.url.searchParams.get(SESSION_ID_KEY) ?? '';
	const totpChallengeId = page.url.searchParams.get('totpChallengeId') ?? '';

	onMount(() => {
		if (totpChallengeId.length > 0) {
			goto(`/login/totp/${totpChallengeId}`);
			return;
		}

		if (
			!oauthToken ||
			oauthToken.length === 0 ||
			!applicationName ||
			applicationName.length === 0
		) {
			goto('/login');
			return;
		}

		oauthProcessing = true;
		processOauthToken(oauthToken).then((response) => {
			oauthProcessing = false;
			if (response.ok) {
				window.location.href = redirectTo;
			} else {
				hasOauthError = true;
				goto('/login');
			}
		});
	});
</script>

<div class="mt-40 flex items-center justify-center">
	<div class="space-y-6 rounded-lg bg-white p-6 shadow-lg dark:bg-gray-900">
		<h1 class="text-center text-2xl font-semibold text-gray-800 dark:text-gray-100">
			{#if oauthProcessing}
				Processing your third-party sign in from your {capitalize(applicationName)} account...
				<Spinner />
			{/if}
		</h1>
		{#if hasOauthError}
			<p class="text-center text-sm text-gray-600 dark:text-gray-400">
				Please try again. Redirecting you to the login page...
			</p>
		{/if}
	</div>
</div>
