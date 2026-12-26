import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
import { redirect, type RequestEvent } from '@sveltejs/kit';
import { findLinkedAccountsFromUserId } from '../../db/actions/linkedAccount';
import { findUserById } from '../../db/actions/user';
import { createSuccessResponse, validateAndHandleRequest } from '../../helpers/controllers';
import {
	DiscordOauthProvider,
	GithubOauthProvider,
	GoogleOauthProvider,
} from '../../helpers/oauth';

export type TSettingsLoadData = {
	linkedAccounts: Awaited<ReturnType<typeof findLinkedAccountsFromUserId>>;
	googleAuthorizationUrl: string;
	discordAuthorizationUrl: string;
	githubAuthorizationUrl: string;
	emailVerified: boolean;
};

export async function handleGetUserSettings(event: RequestEvent): Promise<TSettingsLoadData>;
export async function handleGetUserSettings(event: RequestEvent) {
	return await validateAndHandleRequest(event, 'page-server-load', {}, async (_) => {
		if (event.locals.user.id === NULLABLE_USER.id) {
			redirect(HttpStatus.Found, '/');
		}

		const [linkedAccounts, user] = await Promise.all([
			findLinkedAccountsFromUserId(event.locals.user.id, true),
			findUserById(event.locals.user.id, { emailVerified: true }),
		]);

		const googleAuthProvider = new GoogleOauthProvider(event);
		const discordAuthProvider = new DiscordOauthProvider(event);
		const githubAuthProvider = new GithubOauthProvider(event);

		const [googleAuthorizationUrl, discordAuthorizationUrl, githubAuthorizationUrl] =
			await Promise.all([
				googleAuthProvider.getAuthorizationUrl(),
				discordAuthProvider.getAuthorizationUrl(),
				githubAuthProvider.getAuthorizationUrl(),
			]);

		return createSuccessResponse('page-server-load', 'Successfully fetched the user settings', {
			discordAuthorizationUrl,
			githubAuthorizationUrl,
			googleAuthorizationUrl,
			linkedAccounts,
			emailVerified: user?.emailVerified ?? false,
		});
	});
}
