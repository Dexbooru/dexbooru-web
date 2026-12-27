import { OTP_PRIVATE_KEY } from '#lib/server/runtimeEnv.ts';
import { TOTP_CHALLENGE_EXPIRY_SECONDS, TOTP_CODE_LENGTH } from '#lib/shared/constants/totp.ts';
import type { TTotpChallenge } from '#lib/shared/types/totp.ts';
import crypto from 'node:crypto';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import {
	TOTP_ALGORITHM,
	TOTP_CODE_EXPIRY_TIME_SECONDS,
	TOTP_ISSUER_NAME,
	TOTP_KEY_PREFIX,
	TOTP_QR_CODE_WIDTH,
	TOTP_SECRET_BYTE_LENGTH,
	TOTP_SECRET_ENCRYPTION_VERSION,
} from '../constants/totp';
import redis from '../db/redis';

const getTotpSecretEncryptionKey = (): Buffer => {
	if (!OTP_PRIVATE_KEY) {
		throw new Error(
			'OTP_PRIVATE_KEY must be set to a non-empty value to use TOTP two-factor authentication',
		);
	}
	return crypto.createHash('sha256').update(OTP_PRIVATE_KEY).digest();
};

export const generateTotpSecret = (): string => {
	return new OTPAuth.Secret({ size: TOTP_SECRET_BYTE_LENGTH }).base32;
};

export const encryptTotpSecret = (secretBase32: string): string => {
	const iv = crypto.randomBytes(12);
	const cipher = crypto.createCipheriv('aes-256-gcm', getTotpSecretEncryptionKey(), iv);
	const ciphertext = Buffer.concat([cipher.update(secretBase32, 'utf8'), cipher.final()]);
	const authTag = cipher.getAuthTag();
	return [
		TOTP_SECRET_ENCRYPTION_VERSION,
		iv.toString('base64'),
		authTag.toString('base64'),
		ciphertext.toString('base64'),
	].join(':');
};

export const decryptTotpSecret = (stored: string): string => {
	const [version, ivB64, tagB64, cipherB64] = stored.split(':');
	if (version !== TOTP_SECRET_ENCRYPTION_VERSION || !ivB64 || !tagB64 || !cipherB64) {
		throw new Error('Malformed encrypted TOTP secret');
	}
	const decipher = crypto.createDecipheriv(
		'aes-256-gcm',
		getTotpSecretEncryptionKey(),
		Buffer.from(ivB64, 'base64'),
	);
	decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
	const plaintext = Buffer.concat([
		decipher.update(Buffer.from(cipherB64, 'base64')),
		decipher.final(),
	]);
	return plaintext.toString('utf8');
};

const buildTotpClient = (secretBase32: string, label: string) => {
	return new OTPAuth.TOTP({
		issuer: TOTP_ISSUER_NAME,
		label,
		digits: TOTP_CODE_LENGTH,
		period: TOTP_CODE_EXPIRY_TIME_SECONDS,
		secret: OTPAuth.Secret.fromBase32(secretBase32),
		algorithm: TOTP_ALGORITHM,
	});
};

export const generateTotpDataUri = async (secretBase32: string, label: string) => {
	const userTotp = buildTotpClient(secretBase32, label);
	const rawTotpData = userTotp.toString();
	const totpUri = await QRCode.toDataURL(rawTotpData, {
		width: TOTP_QR_CODE_WIDTH,
	});

	return totpUri;
};

export const isValidOtpCode = (secretBase32: string, otpCode: string) => {
	const userTotp = buildTotpClient(secretBase32, TOTP_ISSUER_NAME);
	const validationResult = userTotp.validate({
		token: otpCode,
	});

	return validationResult !== null;
};

export const deleteTotpChallenge = async (challengeId: string) => {
	const challengeIdKey = `${TOTP_KEY_PREFIX}${challengeId}`;
	return await redis.del(challengeIdKey);
};

export const getTotpChallenge = async (challengeId: string): Promise<TTotpChallenge | null> => {
	const challengeIdKey = `${TOTP_KEY_PREFIX}${challengeId}`;
	const data = await redis.get(challengeIdKey);
	return data ? (JSON.parse(data) as TTotpChallenge) : null;
};

export const createTotpChallenge = async (
	username: string,
	ipAddress: string,
	rememberMe: boolean,
) => {
	const challengeData = {
		username,
		ipAddress,
		rememberMe,
	};

	const challengeId = crypto.randomUUID();
	const challengeIdKey = `${TOTP_KEY_PREFIX}${challengeId}`;

	await redis.set(challengeIdKey, JSON.stringify(challengeData), {
		EX: TOTP_CHALLENGE_EXPIRY_SECONDS,
	});

	return challengeId;
};
