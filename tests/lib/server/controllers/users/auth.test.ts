import { describe, it, expect, beforeEach, vi } from 'vitest';
import { handleUserAuthFlowForm } from '#lib/server/controllers/users/authentication.ts';
import {
	handleGenerateUserTotpData,
	handleGetUserTotp,
	handleProcessUserTotp,
	handleToggleUserTwoFactorAuthentication,
} from '#lib/server/controllers/users/totp.ts';
import {
	mockUserActions,
	mockControllerHelpers,
	mockPasswordHelpers,
	mockTotpHelpers,
	mockPreferenceActions,
	mockSessionHelpers,
} from '../../../../mocks';
import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import type { Prisma } from '#generated/prisma/client.ts';

type TUser = Prisma.UserGetPayload<Record<string, never>>;
type TPreferences = Prisma.UserPreferenceGetPayload<Record<string, never>>;

describe('auth and totp controllers', () => {
	const mockUser = { id: 'u1', username: 'testuser', email: 'test@example.com' };
	const mockEvent = {
		locals: { user: mockUser },
		cookies: {
			set: vi.fn(),
			delete: vi.fn(),
		},
		getClientAddress: vi.fn().mockReturnValue('127.0.0.1'),
		url: new URL('http://localhost'),
	} as unknown as RequestEvent;

	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('handleUserAuthFlowForm', () => {
		it('should successfully authenticate user without TOTP', async () => {
			mockUserActions.findUserByName.mockResolvedValue({
				id: 'u1',
				password: 'hashed_password',
			} as TUser);
			mockPasswordHelpers.doPasswordsMatch.mockResolvedValue(true);
			mockPreferenceActions.findUserPreferences.mockResolvedValue({
				twoFactorAuthenticationEnabled: false,
			} as TPreferences);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({
						form: { username: 'testuser', password: 'password', rememberMe: true },
					});
				},
			);
			vi.mocked(redirect).mockImplementation(() => {
				throw { status: 302 };
			});

			await expect(handleUserAuthFlowForm(mockEvent)).rejects.toEqual({ status: 302 });

			expect(mockEvent.cookies.set).toHaveBeenCalled();
			expect(redirect).toHaveBeenCalledWith(302, '/posts');
		});

		it('should redirect to TOTP if 2FA enabled', async () => {
			mockUserActions.findUserByName.mockResolvedValue({
				id: 'u1',
				username: 'testuser',
				password: 'hashed_password',
			} as TUser);
			mockPasswordHelpers.doPasswordsMatch.mockResolvedValue(true);
			mockPreferenceActions.findUserPreferences.mockResolvedValue({
				twoFactorAuthenticationEnabled: true,
			} as TPreferences);
			mockTotpHelpers.createTotpChallenge.mockResolvedValue('challenge-id');
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({
						form: { username: 'testuser', password: 'password', rememberMe: true },
					});
				},
			);
			vi.mocked(redirect).mockImplementation(() => {
				throw { status: 302 };
			});

			await expect(handleUserAuthFlowForm(mockEvent)).rejects.toEqual({ status: 302 });

			expect(redirect).toHaveBeenCalledWith(
				302,
				expect.stringContaining('/login/totp/challenge-id'),
			);
		});
	});

	describe('handleProcessUserTotp', () => {
		const totpForm = {
			pathParams: { challengeId: 'c1' },
			form: { otpCode: '123456' },
		};

		beforeEach(() => {
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback(totpForm);
				},
			);
			mockPreferenceActions.findUserPreferences.mockResolvedValue({
				totpSecret: 'enc:secret',
			} as never);
			mockTotpHelpers.decryptTotpSecret.mockReturnValue('PLAINTEXTBASE32SECRET');
		});

		it('should successfully authenticate with valid TOTP', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue({
				username: 'testuser',
				ipAddress: '127.0.0.1',
				rememberMe: true,
			});
			mockUserActions.findUserByName.mockResolvedValue({
				id: 'u1',
				username: 'testuser',
			} as TUser);
			mockTotpHelpers.isValidOtpCode.mockReturnValue(true);
			vi.mocked(redirect).mockImplementation(() => {
				throw { status: 302 };
			});

			await expect(handleProcessUserTotp(mockEvent)).rejects.toEqual({ status: 302 });

			expect(mockTotpHelpers.isValidOtpCode).toHaveBeenCalledWith(
				'PLAINTEXTBASE32SECRET',
				'123456',
			);
			expect(mockEvent.cookies.set).toHaveBeenCalled();
			expect(mockTotpHelpers.deleteTotpChallenge).toHaveBeenCalledWith('c1');
			expect(redirect).toHaveBeenCalledWith(302, '/posts');
		});

		it('redirects to login when the account has no stored TOTP secret', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue({
				username: 'testuser',
				ipAddress: '127.0.0.1',
				rememberMe: true,
			});
			mockUserActions.findUserByName.mockResolvedValue({
				id: 'u1',
				username: 'testuser',
			} as TUser);
			mockPreferenceActions.findUserPreferences.mockResolvedValue({ totpSecret: null } as never);
			vi.mocked(redirect).mockImplementation(() => {
				throw { status: 302 };
			});

			await expect(handleProcessUserTotp(mockEvent)).rejects.toEqual({ status: 302 });
			expect(mockTotpHelpers.isValidOtpCode).not.toHaveBeenCalled();
			expect(redirect).toHaveBeenCalledWith(302, '/login');
		});

		it('authenticates as the challenge account, not any form-supplied username', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue({
				username: 'mallory',
				ipAddress: '127.0.0.1',
				rememberMe: true,
			});
			mockControllerHelpers.validateAndHandleRequest.mockImplementationOnce(
				async (event, handlerType, schema, callback) => {
					return await callback({
						pathParams: { challengeId: 'c1' },
						form: { otpCode: '123456', username: 'victim_anna' },
					});
				},
			);
			mockUserActions.findUserByName.mockResolvedValue({
				id: 'mallory-id',
				username: 'mallory',
			} as TUser);
			mockTotpHelpers.isValidOtpCode.mockReturnValue(true);
			vi.mocked(redirect).mockImplementation(() => {
				throw { status: 302 };
			});

			await expect(handleProcessUserTotp(mockEvent)).rejects.toEqual({ status: 302 });

			expect(mockUserActions.findUserByName).toHaveBeenCalledWith('mallory', expect.anything());
			expect(mockUserActions.findUserByName).not.toHaveBeenCalledWith(
				'victim_anna',
				expect.anything(),
			);
			expect(mockSessionHelpers.generateEncodedUserTokenFromRecord).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'mallory-id', username: 'mallory' }),
				true,
			);
		});

		it('should return a form error when the OTP code is invalid', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue({
				username: 'testuser',
				ipAddress: '127.0.0.1',
				rememberMe: true,
			});
			mockUserActions.findUserByName.mockResolvedValue({
				id: 'u1',
				username: 'testuser',
			} as TUser);
			mockTotpHelpers.isValidOtpCode.mockReturnValue(false);

			await handleProcessUserTotp(mockEvent);

			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalledWith(
				'form-action',
				401,
				'The provided TOTP code was incorrect',
				{ reason: 'The provided code was incorrect, please try again!' },
			);
			expect(redirect).not.toHaveBeenCalled();
		});

		it('should redirect to login when the challenge is missing', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue(null);
			vi.mocked(redirect).mockImplementation(() => {
				throw { status: 302 };
			});

			await expect(handleProcessUserTotp(mockEvent)).rejects.toEqual({ status: 302 });
			expect(redirect).toHaveBeenCalledWith(302, '/login');
		});

		it('should redirect to login when the client IP does not match the challenge', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue({ ipAddress: '10.0.0.1' });
			vi.mocked(redirect).mockImplementation(() => {
				throw { status: 302 };
			});

			await expect(handleProcessUserTotp(mockEvent)).rejects.toEqual({ status: 302 });
			expect(redirect).toHaveBeenCalledWith(302, '/login');
		});

		it('should redirect to login when the user does not exist', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue({ ipAddress: '127.0.0.1' });
			mockUserActions.findUserByName.mockResolvedValue(null);
			vi.mocked(redirect).mockImplementation(() => {
				throw { status: 302 };
			});

			await expect(handleProcessUserTotp(mockEvent)).rejects.toEqual({ status: 302 });
			expect(redirect).toHaveBeenCalledWith(302, '/login');
		});
	});

	describe('handleGetUserTotp', () => {
		const challengeData = {
			username: 'testuser',
			ipAddress: '127.0.0.1',
			rememberMe: true,
		};

		beforeEach(() => {
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({ pathParams: { challengeId: 'c1' } });
				},
			);
		});

		it('should return username and rememberMe for the API route', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue(challengeData);

			await handleGetUserTotp(mockEvent, 'api-route');

			expect(mockControllerHelpers.createSuccessResponse).toHaveBeenCalledWith(
				'api-route',
				'Successfully fetched the login TOTP challenge',
				{ username: 'testuser', rememberMe: true },
			);
		});

		it('should return the challenge payload for the page load', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue(challengeData);

			await handleGetUserTotp(mockEvent);

			expect(mockControllerHelpers.createSuccessResponse).toHaveBeenCalledWith(
				'page-server-load',
				'Successfully fetched the login TOTP challenge id',
				{ challengeData },
			);
		});

		it('should return 404 when the API route cannot find the challenge', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue(null);

			await handleGetUserTotp(mockEvent, 'api-route');

			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalledWith(
				'api-route',
				404,
				'The TOTP challenge was not found or has expired',
			);
		});

		it('should redirect to login when the page load cannot find the challenge', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue(null);
			vi.mocked(redirect).mockImplementation(() => {
				throw { status: 302 };
			});

			await expect(handleGetUserTotp(mockEvent)).rejects.toEqual({ status: 302 });
			expect(redirect).toHaveBeenCalledWith(302, '/login');
		});

		it('should return 403 when the API route client IP does not match', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue({
				...challengeData,
				ipAddress: '10.0.0.1',
			});

			await handleGetUserTotp(mockEvent, 'api-route');

			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalledWith(
				'api-route',
				403,
				'The TOTP challenge is not valid for this client',
			);
		});

		it('should redirect to login when the page load client IP does not match', async () => {
			mockTotpHelpers.getTotpChallenge.mockResolvedValue({
				...challengeData,
				ipAddress: '10.0.0.1',
			});
			vi.mocked(redirect).mockImplementation(() => {
				throw { status: 302 };
			});

			await expect(handleGetUserTotp(mockEvent)).rejects.toEqual({ status: 302 });
			expect(redirect).toHaveBeenCalledWith(302, '/login');
		});
	});

	describe('handleGenerateUserTotpData', () => {
		beforeEach(() => {
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({ body: { password: 'password' } });
				},
			);
			mockUserActions.findUserById.mockResolvedValue({
				id: 'u1',
				username: 'testuser',
				password: 'hashed_password',
			} as TUser);
			mockPasswordHelpers.doPasswordsMatch.mockResolvedValue(true);
			mockPreferenceActions.findUserPreferences.mockResolvedValue({
				twoFactorAuthenticationEnabled: false,
				totpSecret: null,
			} as never);
		});

		it('mints and persists a fresh encrypted per-user secret, then returns its QR', async () => {
			mockTotpHelpers.generateTotpSecret.mockReturnValue('FRESHBASE32SECRET');
			mockTotpHelpers.encryptTotpSecret.mockReturnValue('enc:fresh');
			mockTotpHelpers.generateTotpDataUri.mockResolvedValue('data:image/png;base64,QR');

			await handleGenerateUserTotpData(mockEvent);

			expect(mockTotpHelpers.encryptTotpSecret).toHaveBeenCalledWith('FRESHBASE32SECRET');
			expect(mockPreferenceActions.updateUserPreferences).toHaveBeenCalledWith(
				'u1',
				expect.objectContaining({ totpSecret: 'enc:fresh' }),
			);
			expect(mockTotpHelpers.generateTotpDataUri).toHaveBeenCalledWith(
				'FRESHBASE32SECRET',
				'testuser',
			);
		});

		it('refuses to overwrite the active secret when 2FA is already enabled', async () => {
			mockPreferenceActions.findUserPreferences.mockResolvedValue({
				twoFactorAuthenticationEnabled: true,
				totpSecret: 'enc:active',
			} as never);

			await handleGenerateUserTotpData(mockEvent);

			expect(mockTotpHelpers.generateTotpSecret).not.toHaveBeenCalled();
			expect(mockPreferenceActions.updateUserPreferences).not.toHaveBeenCalled();
			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalledWith(
				'api-route',
				409,
				expect.stringContaining('already enabled'),
			);
		});
	});

	describe('handleToggleUserTwoFactorAuthentication', () => {
		it('enables 2FA only after confirming a code against the stored secret', async () => {
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({ form: { otpCode: '123456' } });
				},
			);
			mockPreferenceActions.findUserPreferences.mockResolvedValue({
				totpSecret: 'enc:secret',
			} as never);
			mockTotpHelpers.decryptTotpSecret.mockReturnValue('PLAINTEXTBASE32SECRET');
			mockTotpHelpers.isValidOtpCode.mockReturnValue(true);
			mockPreferenceActions.enableTwoFactorAuthenticationForSecret.mockResolvedValue(true);

			await handleToggleUserTwoFactorAuthentication(mockEvent);

			expect(mockTotpHelpers.isValidOtpCode).toHaveBeenCalledWith(
				'PLAINTEXTBASE32SECRET',
				'123456',
			);
			expect(mockPreferenceActions.enableTwoFactorAuthenticationForSecret).toHaveBeenCalledWith(
				'u1',
				'enc:secret',
			);
			expect(mockPreferenceActions.updateUserPreferences).not.toHaveBeenCalled();
		});

		it('rejects enable when the stored secret changed before confirmation', async () => {
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({ form: { otpCode: '123456' } });
				},
			);
			mockPreferenceActions.findUserPreferences.mockResolvedValue({
				totpSecret: 'enc:secret',
			} as never);
			mockTotpHelpers.decryptTotpSecret.mockReturnValue('PLAINTEXTBASE32SECRET');
			mockTotpHelpers.isValidOtpCode.mockReturnValue(true);
			mockPreferenceActions.enableTwoFactorAuthenticationForSecret.mockResolvedValue(false);

			await handleToggleUserTwoFactorAuthentication(mockEvent);

			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalledWith(
				'form-action',
				409,
				expect.stringContaining('changed'),
				expect.anything(),
			);
		});

		it('refuses to enable when no secret has been provisioned', async () => {
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({ form: { otpCode: '123456' } });
				},
			);
			mockPreferenceActions.findUserPreferences.mockResolvedValue({ totpSecret: null } as never);

			await handleToggleUserTwoFactorAuthentication(mockEvent);

			expect(mockTotpHelpers.isValidOtpCode).not.toHaveBeenCalled();
			expect(mockControllerHelpers.createErrorResponse).toHaveBeenCalledWith(
				'form-action',
				400,
				expect.stringContaining('Generate and scan a new 2FA secret'),
				expect.anything(),
			);
			expect(mockPreferenceActions.updateUserPreferences).not.toHaveBeenCalled();
		});

		it('clears the stored secret when disabling via password', async () => {
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (event, handlerType, schema, callback) => {
					return await callback({ form: { password: 'password' } });
				},
			);
			mockUserActions.findUserById.mockResolvedValue({
				id: 'u1',
				password: 'hashed_password',
			} as TUser);
			mockPasswordHelpers.doPasswordsMatch.mockResolvedValue(true);

			await handleToggleUserTwoFactorAuthentication(mockEvent);

			expect(mockPreferenceActions.updateUserPreferences).toHaveBeenCalledWith(
				'u1',
				expect.objectContaining({ twoFactorAuthenticationEnabled: false, totpSecret: null }),
			);
		});
	});
});
