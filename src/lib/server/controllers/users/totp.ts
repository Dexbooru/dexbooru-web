import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { SESSION_ID_KEY } from '#lib/shared/constants/session.ts';
import { isRedirect, redirect, type RequestEvent } from '@sveltejs/kit';
import type { CookieSerializeOptions } from '../../constants/cookies';
import { AUTH_USER_SELECTORS, PUBLIC_USER_SELECTORS } from '../../constants/users';
import { findUserById, findUserByName } from '../../db/actions/user';
import {
	enableTwoFactorAuthenticationForSecret,
	findUserPreferences,
	updateUserPreferences,
} from '../../db/actions/preference';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import { buildCookieOptions } from '../../helpers/cookies';
import { doPasswordsMatch } from '../../helpers/password';
import { generateEncodedUserTokenFromRecord } from '../../helpers/sessions';
import {
	decryptTotpSecret,
	deleteTotpChallenge,
	encryptTotpSecret,
	generateTotpDataUri,
	generateTotpSecret,
	getTotpChallenge,
	isValidOtpCode,
} from '../../helpers/totp';
import logger from '../../logging/logger';
import type { TControllerHandlerVariant } from '../../types/controllers';
import {
	UserProcessTotpSchema,
	UserGetTotpSchema,
	UserOtpGenerateSchema,
	User2faEnableSchema,
} from '../request-schemas/users';

export const handleProcessUserTotp = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'form-action',
		UserProcessTotpSchema,
		async (data) => {
			const { challengeId } = data.pathParams;
			const { otpCode } = data.form;

			try {
				const totpChallenge = await getTotpChallenge(challengeId);
				if (!totpChallenge) {
					redirect(HttpStatus.Found, '/login');
				}

				const ipAddress = event.getClientAddress();
				if (ipAddress !== totpChallenge.ipAddress) {
					redirect(HttpStatus.Found, '/login');
				}

				const { username, rememberMe } = totpChallenge;

				const user = await findUserByName(username, PUBLIC_USER_SELECTORS);
				if (!user) {
					redirect(HttpStatus.Found, '/login');
				}

				const preferences = await findUserPreferences(user.id);
				if (!preferences.totpSecret) {
					redirect(HttpStatus.Found, '/login');
				}

				let isTotpCodeValid = false;
				try {
					isTotpCodeValid = isValidOtpCode(decryptTotpSecret(preferences.totpSecret), otpCode);
				} catch (decryptError) {
					logger.error('Failed to decrypt stored TOTP secret', {
						userId: user.id,
						error: decryptError,
					});
					redirect(HttpStatus.Found, '/login');
				}
				if (!isTotpCodeValid) {
					return createErrorResponse(
						'form-action',
						HttpStatus.Unauthorized,
						'The provided TOTP code was incorrect',
						{
							reason: 'The provided code was incorrect, please try again!',
						},
					);
				}

				const encodedAuthToken = generateEncodedUserTokenFromRecord(user, rememberMe);
				event.cookies.set(
					SESSION_ID_KEY,
					encodedAuthToken,
					buildCookieOptions(rememberMe) as CookieSerializeOptions & { path: string },
				);

				await deleteTotpChallenge(challengeId);

				redirect(HttpStatus.Found, `/posts`);
			} catch (error) {
				if (isRedirect(error)) throw error;

				logger.error(error);
				return createErrorResponse(
					'form-action',
					HttpStatus.InternalServerError,
					'An unexpected error occured while submitting the user OTP',
				);
			}
		},
	);
};

export const handleGetUserTotp = async (
	event: RequestEvent,
	handlerType: TControllerHandlerVariant = 'page-server-load',
) => {
	return await validateAndHandleRequest(event, handlerType, UserGetTotpSchema, async (data) => {
		const { challengeId } = data.pathParams;
		try {
			const challengeData = await getTotpChallenge(challengeId);
			if (!challengeData) {
				if (handlerType === 'api-route') {
					return createErrorResponse(
						handlerType,
						HttpStatus.NotFound,
						'The TOTP challenge was not found or has expired',
					);
				}
				redirect(HttpStatus.Found, '/login');
			}

			const ipAddress = event.getClientAddress();
			if (ipAddress !== challengeData.ipAddress) {
				if (handlerType === 'api-route') {
					return createErrorResponse(
						handlerType,
						HttpStatus.Forbidden,
						'The TOTP challenge is not valid for this client',
					);
				}
				redirect(HttpStatus.Found, '/login');
			}

			if (handlerType === 'api-route') {
				return createSuccessResponse(handlerType, 'Successfully fetched the login TOTP challenge', {
					username: challengeData.username,
					rememberMe: challengeData.rememberMe,
				});
			}

			return createSuccessResponse(
				handlerType,
				'Successfully fetched the login TOTP challenge id',
				{
					challengeData,
				},
			);
		} catch (error) {
			if (isRedirect(error)) throw error;
			if (handlerType === 'api-route') {
				return createErrorResponse(
					handlerType,
					HttpStatus.InternalServerError,
					'An unexpected error occured while fetching the TOTP form',
				);
			}
			throw createErrorResponse(
				handlerType,
				HttpStatus.InternalServerError,
				'An unexpected error occured while fetching the TOTP form',
			);
		}
	});
};

export const handleGenerateUserTotpData = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'api-route',
		UserOtpGenerateSchema,
		async (data) => {
			const { password } = data.body;

			try {
				const user = await findUserById(event.locals.user.id, AUTH_USER_SELECTORS);
				if (!user) {
					return createErrorResponse(
						'api-route',
						HttpStatus.NotFound,
						`A user with the id: ${event.locals.user.id} does not exist`,
					);
				}

				const passwordsMatch = await doPasswordsMatch(password, user.password);
				if (!passwordsMatch) {
					return createErrorResponse(
						'api-route',
						HttpStatus.Unauthorized,
						`The provided password for ${user.id} was incorrect`,
					);
				}

				const preferences = await findUserPreferences(event.locals.user.id);
				if (preferences.twoFactorAuthenticationEnabled) {
					return createErrorResponse(
						'api-route',
						HttpStatus.Conflict,
						'Two factor authentication is already enabled; disable it before generating a new secret',
					);
				}

				const secret = generateTotpSecret();
				await updateUserPreferences(event.locals.user.id, {
					totpSecret: encryptTotpSecret(secret),
					updatedAt: new Date(),
				});

				const totpUri = await generateTotpDataUri(secret, user.username);

				return createSuccessResponse(
					'api-route',
					'Successfully generated TOTP data uri for the user',
					{
						totpUri,
					},
				);
			} catch (error) {
				logger.error(error);

				return createErrorResponse(
					'api-route',
					HttpStatus.InternalServerError,
					'An unexpected error occured while generating the TOTP data for the user',
				);
			}
		},
		true,
	);
};

export const handleToggleUserTwoFactorAuthentication = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'form-action',
		User2faEnableSchema,
		async (data) => {
			const { otpCode, password } = data.form;

			try {
				if (otpCode) {
					const preferences = await findUserPreferences(event.locals.user.id);
					if (!preferences.totpSecret) {
						return createErrorResponse(
							'form-action',
							HttpStatus.BadRequest,
							'Generate and scan a new 2FA secret before enabling two factor authentication',
							{
								message: 'Generate and scan a new 2FA secret before enabling it',
							},
						);
					}

					const isValidCode = isValidOtpCode(decryptTotpSecret(preferences.totpSecret), otpCode);
					if (!isValidCode) {
						return createErrorResponse(
							'form-action',
							HttpStatus.Unauthorized,
							'Incorrect OTP code',
							{
								message: 'Incorrect OTP code provided',
							},
						);
					}

					const enabled = await enableTwoFactorAuthenticationForSecret(
						event.locals.user.id,
						preferences.totpSecret,
					);
					if (!enabled) {
						return createErrorResponse(
							'form-action',
							HttpStatus.Conflict,
							'The 2FA secret changed before it could be confirmed; generate a new code and try again',
							{
								message: 'Please scan the latest QR code and enter a fresh code',
							},
						);
					}
				} else {
					const user = await findUserById(event.locals.user.id, { password: true });
					if (!user) {
						return createErrorResponse(
							'form-action',
							HttpStatus.NotFound,
							`The user called ${event.locals.user.username} does not exist`,
						);
					}

					const passwordsMatch = await doPasswordsMatch(password ?? '', user.password);
					if (!passwordsMatch) {
						return createErrorResponse(
							'form-action',
							HttpStatus.Unauthorized,
							`The provided password for was incorrect`,
						);
					}

					await updateUserPreferences(event.locals.user.id, {
						twoFactorAuthenticationEnabled: false,
						totpSecret: null,
					});
				}

				logger.info(
					`User ${event.locals.user.username} has ${otpCode ? 'enabled' : 'disabled'} two factor authentication`,
				);

				return createSuccessResponse(
					'form-action',
					'Successfully updated thw two factor authentication settings for this user',
				);
			} catch (error) {
				logger.error(error);

				const errorMessage = 'An unexpected error occured while trying to update the OTP settings';
				return createErrorResponse('form-action', HttpStatus.InternalServerError, errorMessage, {
					message: errorMessage,
				});
			}
		},
		true,
	);
};
