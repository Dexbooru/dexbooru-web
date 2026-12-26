import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { dev } from '$app/env';
import { SESSION_ID_KEY } from '#lib/shared/constants/session.ts';
import { isRedirect, redirect, type RequestEvent } from '@sveltejs/kit';
import type { CookieSerializeOptions } from '../../constants/cookies';
import { uploadToBucket } from '../../aws/actions/s3';
import { AWS_PROFILE_PICTURE_BUCKET_NAME } from '../../constants/aws';
import { createEmailVerificationToken } from '../../db/actions/emailVerification';
import {
	createUser,
	deleteUserById,
	findUserById,
	findUserByNameOrEmail,
} from '../../db/actions/user';
import { getCurrentAppVersion } from '#lib/server/changelog/load.ts';
import { createUserPreferences } from '../../db/actions/preference';
import { createErrorResponse, validateAndHandleRequest } from '../../helpers/controllers';
import { buildCookieOptions, clearSessionIdCookie } from '../../helpers/cookies';
import { transformDefaultProfilePicture } from '../../helpers/images';
import { processMediaUpload } from '../../uploads/processMediaUpload';
import { doPasswordsMatch, hashPassword } from '../../helpers/password';
import { generateEncodedUserTokenFromRecord } from '../../helpers/sessions';
import logger from '../../logging/logger';
import {
	DEXBOORU_NO_REPLY_EMAIL_ADDRESS,
	DEXBOORU_SUPPORT_DISPLAY_NAME,
	EMAIL_VERIFICATION_SUBJECT,
} from '../../constants/email';
import { buildEmailVerificationTemplate, sendEmail } from '../../helpers/email';
import { UserDeleteSchema, UserCreateSchema } from '../request-schemas/users';

export const handleDeleteUser = async (event: RequestEvent) => {
	return await validateAndHandleRequest(
		event,
		'form-action',
		UserDeleteSchema,
		async (data) => {
			const { confirmedPassword } = data.form;

			try {
				const user = await findUserById(event.locals.user.id, { password: true });
				if (!user) {
					return createErrorResponse(
						'form-action',
						HttpStatus.NotFound,
						`A user with the id: ${event.locals.user.id} could not be found`,
					);
				}

				const passwordsMatch = await doPasswordsMatch(confirmedPassword, user?.password);
				if (!passwordsMatch) {
					return createErrorResponse(
						'form-action',
						HttpStatus.Unauthorized,
						'The provided password does not match, so deleting the account is unauthorized',
					);
				}

				await deleteUserById(event.locals.user.id);
				clearSessionIdCookie(event.cookies);

				redirect(HttpStatus.Found, '/posts');
			} catch (error) {
				if (isRedirect(error)) throw error;
				return createErrorResponse(
					'form-action',
					HttpStatus.InternalServerError,
					'An unexpected error occured while trying to delete the user',
				);
			}
		},
		true,
	);
};

export const handleCreateUser = async (event: RequestEvent) => {
	logger.info('Registration request received');

	return await validateAndHandleRequest(event, 'form-action', UserCreateSchema, async (data) => {
		const { email, username, password, confirmedPassword, profilePicture } = data.form;

		if (password !== confirmedPassword) {
			logger.warn('Registration failed: password mismatch', { username });
			return createErrorResponse(
				'form-action',
				HttpStatus.BadRequest,
				'Invalid registration data',
				{
					email,
					username,
					reason: 'The password does not match the confirmed password!',
				},
			);
		}

		try {
			logger.info('Checking for existing user', { username });
			const user = await findUserByNameOrEmail(email, username);
			if (user) {
				logger.warn('Registration failed: username or email already exists', {
					username,
				});
				return createErrorResponse(
					'form-action',
					HttpStatus.Conflict,
					'Invalid registration data',
					{
						email,
						username,
						reason: 'An account with this username or email already exists!',
					},
				);
			}

			let finalProfilePictureUrl = '';

			if (profilePicture instanceof globalThis.File && profilePicture.size > 0) {
				logger.info('Processing custom profile picture via media upload queue', { username });
				const processed = await processMediaUpload({
					resourceType: 'user-profiles',
					files: [profilePicture],
					emitProgress: false,
				});
				const processedUrl = processed.imageUrls[0];
				if (!processedUrl) {
					throw new Error('Profile picture processing returned no image URL');
				}
				finalProfilePictureUrl = processedUrl;
			} else {
				logger.info('Generating default profile picture', { username });
				const finalProfilePictureBuffer = await transformDefaultProfilePicture(username);
				logger.info('Uploading default profile picture to S3', { username });
				finalProfilePictureUrl = await uploadToBucket(
					AWS_PROFILE_PICTURE_BUCKET_NAME,
					'profile_pictures',
					finalProfilePictureBuffer,
				);
			}

			logger.info('Creating user account', { username, autoVerifyEmail: dev });
			const hashedPassword = await hashPassword(password);

			const newUser = await createUser(
				username,
				email,
				hashedPassword,
				finalProfilePictureUrl,
				dev,
			);
			logger.info('User created successfully', {
				userId: newUser.id,
				username: newUser.username,
				emailVerified: newUser.emailVerified,
			});

			const encodedAuthToken = generateEncodedUserTokenFromRecord(newUser, true);
			event.cookies.set(
				SESSION_ID_KEY,
				encodedAuthToken,
				buildCookieOptions(true) as CookieSerializeOptions & { path: string },
			);

			logger.info('Creating user preferences', { userId: newUser.id });
			await createUserPreferences(newUser.id, {
				lastSeenChangelogVersion: getCurrentAppVersion(),
			});

			if (dev) {
				logger.info('Skipping verification email in development mode', { userId: newUser.id });
			} else {
				try {
					logger.info('Sending verification email', { userId: newUser.id });
					const verificationToken = await createEmailVerificationToken(newUser.id);
					await sendEmail({
						from: {
							name: DEXBOORU_SUPPORT_DISPLAY_NAME,
							address: DEXBOORU_NO_REPLY_EMAIL_ADDRESS,
						},
						to: newUser.email,
						subject: EMAIL_VERIFICATION_SUBJECT,
						html: buildEmailVerificationTemplate(newUser.username, verificationToken.id),
					});
					logger.info('Verification email sent successfully', { userId: newUser.id });
				} catch (emailError) {
					logger.error('Failed to send verification email', {
						userId: newUser.id,
						message: emailError instanceof Error ? emailError.message : String(emailError),
					});
				}
			}

			logger.info('Registration completed, redirecting to posts', { userId: newUser.id });
			redirect(HttpStatus.Found, `/posts`);
		} catch (error) {
			if (isRedirect(error)) throw error;

			logger.error('Unexpected error during user registration', {
				username,
				message: error instanceof Error ? error.message : String(error),
			});
			return createErrorResponse(
				'form-action',
				HttpStatus.InternalServerError,
				'An unexpected error occured during user account registration',
			);
		}
	});
};
