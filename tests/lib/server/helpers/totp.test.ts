import { describe, expect, it, vi } from 'vitest';
import * as OTPAuth from 'otpauth';
import {
	decryptTotpSecret,
	encryptTotpSecret,
	generateTotpSecret,
	isValidOtpCode,
} from '#lib/server/helpers/totp.ts';

vi.unmock('#lib/server/helpers/totp.ts');
vi.mock('#lib/server/runtimeEnv.ts', () => ({
	OTP_PRIVATE_KEY: '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff',
}));

const codeFor = (secretBase32: string): string =>
	new OTPAuth.TOTP({
		secret: OTPAuth.Secret.fromBase32(secretBase32),
		digits: 6,
		period: 30,
		algorithm: 'SHA1',
	}).generate();

describe('per-user TOTP secret helpers', () => {
	it('generates a fresh, unique secret each time', () => {
		const a = generateTotpSecret();
		const b = generateTotpSecret();

		expect(a).toMatch(/^[A-Z2-7]+$/);
		expect(a.length).toBeGreaterThanOrEqual(16);
		expect(a).not.toEqual(b);
	});

	it('encrypts at rest and round-trips back to the same secret', () => {
		const secret = generateTotpSecret();

		const stored = encryptTotpSecret(secret);

		expect(stored.startsWith('v1:')).toBe(true);
		expect(stored).not.toContain(secret);
		expect(stored.split(':')).toHaveLength(4);
		expect(decryptTotpSecret(stored)).toEqual(secret);
	});

	it('uses a random IV so the same secret encrypts to different ciphertexts', () => {
		expect(encryptTotpSecret('JBSWY3DPEHPK3PXP')).not.toEqual(
			encryptTotpSecret('JBSWY3DPEHPK3PXP'),
		);
	});

	it('rejects tampered ciphertext (GCM auth tag)', () => {
		const parts = encryptTotpSecret(generateTotpSecret()).split(':');
		parts[3] = Buffer.from('tampered-ciphertext').toString('base64');

		expect(() => decryptTotpSecret(parts.join(':'))).toThrow();
	});

	it('validates a live code generated from the same secret', () => {
		const secret = generateTotpSecret();

		expect(isValidOtpCode(secret, codeFor(secret))).toBe(true);
	});

	it('does not accept a code generated from a different secret', () => {
		const otherSecret = generateTotpSecret();
		const codeForOther = codeFor(otherSecret);

		let ownSecret = generateTotpSecret();
		while (ownSecret === otherSecret) ownSecret = generateTotpSecret();

		expect(isValidOtpCode(ownSecret, codeForOther)).toBe(false);
	});
});
