import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
import { SESSION_ID_KEY } from '#lib/shared/constants/session.ts';
import { isRedirect, redirect, type RequestEvent } from '@sveltejs/kit';
import { AUTH_USER_SELECTORS } from '../../constants/users';
import { findUserByName, findUserById, findUserByEmail } from '../../db/actions/user';
import { findUserPreferences } from '../../db/actions/preference';
import {
	createErrorResponse,
	createSuccessResponse,
	validateAndHandleRequest,
} from '../../helpers/controllers';
import { getSafeRedirectTo } from '../../helpers/redirect';
import { buildCookieOptions, clearSessionIdCookie } from '../../helpers/cookies';
import { doPasswordsMatch } from '../../helpers/password';
import { generateEncodedUserTokenFromRecord } from '../../helpers/sessions';
import { createTotpChallenge } from '../../helpers/totp';
import { UserAuthFormSchema, UserAuthEndpointSchema } from '../request-schemas/users';
import { SESSION_JWT_API_ENDPOINT_AGE, type CookieSerializeOptions } from '../../constants/cookies';
import type { TUser } from '#lib/shared/types/users.ts';
import type { TRequestSchema } from '../../types/controllers';
import logger from '../../logging/logger';

export const handleUserAuthFlowValidate = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'api-route',
		{} satisfies TRequestSchema,
		async (_) => {
			const user = event.locals.user;
			let isValidUser = true;
			let error: unknown;

			if (user.id === NULLABLE_USER.id) {
				isValidUser = false;
				error = createErrorResponse('api-route', HttpStatus.Unauthorized, 'Invalid user');
			}

			const users = await Promise.all([
				findUserByName(user.username, { id: true }),
				findUserById(user.id, { id: true }),
				findUserByEmail(user.email, { id: true }),
			]);
			let dbUser: TUser | null = user;
			for (const resultUser of users) {
				if (resultUser === null || resultUser.id !== user.id) {
					dbUser = null;
				}
			}

			if (!dbUser) {
				isValidUser = false;
				error = createErrorResponse('api-route', HttpStatus.NotFound, 'User does not exist');
			}

			if (!isValidUser) {
				clearSessionIdCookie(event.cookies);
				return error;
			}

			return createSuccessResponse('api-route', 'The authentication token of the user is valid');
		},
		true,
	);
};

export const handleUserAuthFlowForm = async (event: RequestEvent) => {
	return await validateAndHandleRequest(event, 'form-action', UserAuthFormSchema, async (data) => {
		const rawRedirectTo =
			data.form.redirectTo ?? event.url.searchParams.get('redirectTo') ?? undefined;
		const { username, password, rememberMe } = data.form;
		const errorData = {
			username,
			reason: 'A user with that name does not exist or the provided password was incorrect!',
		};

		try {
			const user = await findUserByName(username, AUTH_USER_SELECTORS);
			if (!user) {
				return createErrorResponse(
					'form-action',
					HttpStatus.Unauthorized,
					'The authentication failed',
					errorData,
				);
			}

			const passwordMatchConfirmed = await doPasswordsMatch(password, user.password);
			if (!passwordMatchConfirmed) {
				return createErrorResponse(
					'form-action',
					HttpStatus.Unauthorized,
					'The authentication failed',
					errorData,
				);
			}

			const preferences = await findUserPreferences(user.id);
			if (preferences && preferences.twoFactorAuthenticationEnabled) {
				const ipAddress = event.getClientAddress();
				const newTotpChallengeId = await createTotpChallenge(user.username, ipAddress, rememberMe);
				redirect(HttpStatus.Found, `/login/totp/${newTotpChallengeId}`);
			}

			const encodedAuthToken = generateEncodedUserTokenFromRecord(user, rememberMe);
			event.cookies.set(
				SESSION_ID_KEY,
				encodedAuthToken,
				buildCookieOptions(rememberMe) as CookieSerializeOptions & { path: string },
			);
			const redirectTo = getSafeRedirectTo(rawRedirectTo, '/posts');
			redirect(HttpStatus.Found, redirectTo);
		} catch (error) {
			if (isRedirect(error)) throw error;
			return createErrorResponse(
				'form-action',
				HttpStatus.InternalServerError,
				'An unexpected error occured while trying to authenticate',
			);
		}
	});
};

export const handleUserAuthFlowEndpoint = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'api-route',
		UserAuthEndpointSchema,
		async (data) => {
			const { username, password } = data.body;

			try {
				const user = await findUserByName(username, AUTH_USER_SELECTORS);
				if (!user) {
					return createErrorResponse(
						'api-route',
						HttpStatus.NotFound,
						`A user called ${username} does not exist`,
					);
				}

				const passwordsMatch = await doPasswordsMatch(password, user.password);
				if (!passwordsMatch) {
					return createErrorResponse(
						'api-route',
						HttpStatus.Unauthorized,
						'The provided password was incorrect, so the authentication failed',
					);
				}

				const encodedAuthToken = generateEncodedUserTokenFromRecord(
					user,
					false,
					SESSION_JWT_API_ENDPOINT_AGE,
				);

				return createSuccessResponse(
					'api-route',
					'Successfully fetched access and refresh tokens for the provided user',
					{
						accessToken: encodedAuthToken,
					},
				);
			} catch (error) {
				logger.error(error);

				return createErrorResponse(
					'api-route',
					HttpStatus.InternalServerError,
					'An unexpected error occured while trying to authenticate',
				);
			}
		},
	);
};
