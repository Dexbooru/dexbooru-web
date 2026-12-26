import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import type { UserAuthenticationSource } from '#generated/prisma/client.ts';
import { DEFAULT_PASSWORD_LENGTH } from '#lib/shared/constants/auth.ts';
import { isRedirect, type RequestEvent } from '@sveltejs/kit';
import {
	DEXBOORU_NO_REPLY_EMAIL_ADDRESS,
	OAUTH_TEMPORARY_PASSWORD_EMAIL_SUBJECT,
} from '../../constants/email';
import { findUserFromPlatformNameAndId } from '../../db/actions/linkedAccount';
import { getCurrentAppVersion } from '#lib/server/changelog/load.ts';
import { createUserPreferences, findUserPreferences } from '../../db/actions/preference';
import { createUser } from '../../db/actions/user';
import { createErrorResponse, validateAndHandleRequest } from '../../helpers/controllers';
import { getSafeRedirectTo } from '../../helpers/redirect';
import { buildOauthPasswordEmailTemplate, sendEmail } from '../../helpers/email';
import {
	DiscordOauthProvider,
	GithubOauthProvider,
	GoogleOauthProvider,
	SkeletonOauthProvider,
} from '../../helpers/oauth';
import { generateRandomPassword, hashPassword } from '../../helpers/password';
import { generateEncodedUserTokenFromRecord } from '../../helpers/sessions';
import { createTotpChallenge } from '../../helpers/totp';
import type { IOauthProvider } from '../../types/oauth';
import { OauthCallbackSchema } from '../request-schemas/oauth';
import {
	buildOauthErrorRedirect,
	buildOauthProcessingUrl,
	handleAccountLink,
	redirectToOauthDestination,
} from './helpers';

export const handleOauthChallenge = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'page-server-load',
		OauthCallbackSchema,
		async (data) => {
			const { state, code } = data.urlSearchParams;
			let nativeReturnUrl: string | undefined;

			try {
				const matchingApplication = SkeletonOauthProvider.getApplicationFromState(state);
				if (!matchingApplication) {
					return createErrorResponse(
						'page-server-load',
						HttpStatus.BadRequest,
						'The provided state does not match any oauth application that is supported',
					);
				}

				let authProvider: IOauthProvider;
				let platformName: UserAuthenticationSource;
				switch (matchingApplication) {
					case 'discord':
						authProvider = new DiscordOauthProvider(event);
						platformName = 'DISCORD';
						break;
					case 'google':
						authProvider = new GoogleOauthProvider(event);
						platformName = 'GOOGLE';
						break;
					case 'github':
						authProvider = new GithubOauthProvider(event);
						platformName = 'GITHUB';
						break;
				}

				const storedState = await authProvider.validateAuthState(state);
				nativeReturnUrl = storedState.nativeReturnUrl;
				const storedRedirectTo = getSafeRedirectTo(storedState.redirectTo, '/posts');
				const accessToken = await authProvider.getToken(code, state);
				const oauthUserData = await authProvider.getUserData(accessToken);
				const userIdFromState = SkeletonOauthProvider.extractUserIdFromState(state);

				if (userIdFromState) {
					await handleAccountLink(
						userIdFromState,
						platformName,
						oauthUserData,
						matchingApplication,
					);

					const encodedAuthToken = generateEncodedUserTokenFromRecord(
						{ id: userIdFromState },
						true,
					);
					const oauthProcessingUrl = buildOauthProcessingUrl({
						token: encodedAuthToken,
						applicationName: matchingApplication,
						redirectTo: '/profile/settings?tab=security',
						nativeReturnUrl,
					});

					redirectToOauthDestination(oauthProcessingUrl);
				} else {
					const matchingDbUser = await findUserFromPlatformNameAndId(
						platformName,
						oauthUserData.id,
					);

					if (matchingDbUser) {
						await handleAccountLink(
							matchingDbUser.id,
							platformName,
							oauthUserData,
							matchingApplication,
						);

						const preferences = await findUserPreferences(matchingDbUser.id);
						if (preferences.twoFactorAuthenticationEnabled) {
							const ipAddress = event.getClientAddress();
							const newTotpChallengeId = await createTotpChallenge(
								matchingDbUser.username,
								ipAddress,
								true,
							);
							redirectToOauthDestination(
								buildOauthProcessingUrl({
									totpChallengeId: newTotpChallengeId,
									applicationName: matchingApplication,
									redirectTo: storedRedirectTo,
									nativeReturnUrl,
								}),
							);
						}

						const encodedAuthToken = generateEncodedUserTokenFromRecord(matchingDbUser, true);
						const oauthProcessingUrl = buildOauthProcessingUrl({
							token: encodedAuthToken,
							applicationName: matchingApplication,
							redirectTo: storedRedirectTo,
							nativeReturnUrl,
						});

						redirectToOauthDestination(oauthProcessingUrl);
					} else {
						const temporaryPassword = generateRandomPassword(DEFAULT_PASSWORD_LENGTH);
						const hashedTemporaryPassword = await hashPassword(temporaryPassword);

						const newUser = await createUser(
							SkeletonOauthProvider.constructPrimaryApplicationUsername(oauthUserData.username),
							oauthUserData.email,
							hashedTemporaryPassword,
							oauthUserData.profilePictureUrl,
							true,
						);

						await createUserPreferences(newUser.id, {
							lastSeenChangelogVersion: getCurrentAppVersion(),
						});
						await handleAccountLink(newUser.id, platformName, oauthUserData, matchingApplication);

						sendEmail({
							sender: `Dexbooru <${DEXBOORU_NO_REPLY_EMAIL_ADDRESS}>`,
							to: newUser.email,
							subject: OAUTH_TEMPORARY_PASSWORD_EMAIL_SUBJECT,
							html: buildOauthPasswordEmailTemplate(
								newUser.username,
								temporaryPassword,
								matchingApplication,
							),
						});

						const encodedAuthToken = generateEncodedUserTokenFromRecord(newUser, true);
						const oauthProcessingUrl = buildOauthProcessingUrl({
							token: encodedAuthToken,
							applicationName: matchingApplication,
							redirectTo: storedRedirectTo,
							nativeReturnUrl,
						});

						redirectToOauthDestination(oauthProcessingUrl);
					}
				}
			} catch (error) {
				if (isRedirect(error)) throw error;

				const errorMesssage = (error as Error).message;
				redirectToOauthDestination(buildOauthErrorRedirect(errorMesssage, nativeReturnUrl));
			}
		},
	);
};
