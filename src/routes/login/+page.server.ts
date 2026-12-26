import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { handleUserAuthFlowForm } from '#lib/server/controllers/users/index.ts';
import {
	DiscordOauthProvider,
	GithubOauthProvider,
	GoogleOauthProvider,
} from '#lib/server/helpers/oauth.ts';
import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
import { redirect } from '@sveltejs/kit';
import type { Action, Actions, PageServerLoad } from './$types';

const handleLogin: Action = async (event) => {
	return await handleUserAuthFlowForm(event);
};

export const actions = {
	default: handleLogin,
} satisfies Actions;

export const load: PageServerLoad = async (event) => {
	if (event.locals.user.id !== NULLABLE_USER.id) {
		redirect(HttpStatus.Found, '/');
	}

	const redirectTo = event.url.searchParams.get('redirectTo') ?? '/';

	const googleAuthProvider = new GoogleOauthProvider(event);
	const discordAuthProvider = new DiscordOauthProvider(event);
	const githubAuthProvider = new GithubOauthProvider(event);

	const [googleAuthorizationUrl, discordAuthorizationUrl, githubAuthorizationUrl] =
		await Promise.all([
			googleAuthProvider.getAuthorizationUrl(redirectTo),
			discordAuthProvider.getAuthorizationUrl(redirectTo),
			githubAuthProvider.getAuthorizationUrl(redirectTo),
		]);

	return {
		discordAuthorizationUrl,
		githubAuthorizationUrl,
		googleAuthorizationUrl,
	};
};
