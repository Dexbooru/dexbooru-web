import { beforeEach, describe, expect, it, vi } from 'vitest';

// Exercise the real TOTP helper (the suite mocks it globally in tests/setup.ts).
vi.unmock('#lib/server/helpers/totp.ts');
// Provide a deterministic key source without loading the SvelteKit private-env module.
vi.mock('#lib/server/runtimeEnv.ts', () => ({
	OTP_PRIVATE_KEY: '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff',
}));

const loadTotp = async () => await import('#lib/server/helpers/totp.ts');

describe('per-user TOTP secret helpers', () => {
	beforeEach(() => {
		vi.resetModules();
	});

	it('generates a fresh, unique secret each time', async () => {
		const { generateTotpSecret } = await loadTotp();
		const a = generateTotpSecret();
		const b = generateTotpSecret();

		expect(a).toMatch(/^[A-Z2-7]+$/); // base32
		expect(a.length).toBeGreaterThanOrEqual(16);
		expect(a).not.toEqual(b);
	});

	it('encrypts at rest and round-trips back to the same secret', async () => {
		const { generateTotpSecret, encryptTotpSecret, decryptTotpSecret } = await loadTotp();
		const secret = generateTotpSecret();

		const stored = encryptTotpSecret(secret);

		expect(stored.startsWith('v1:')).toBe(true);
		expect(stored).not.toContain(secret); // plaintext never stored
		expect(stored.split(':')).toHaveLength(4);
		expect(decryptTotpSecret(stored)).toEqual(secret);
	});

	it('uses a random IV so the same secret encrypts to different ciphertexts', async () => {
		const { encryptTotpSecret } = await loadTotp();
		expect(encryptTotpSecret('JBSWY3DPEHPK3PXP')).not.toEqual(
			encryptTotpSecret('JBSWY3DPEHPK3PXP'),
		);
	});

	it('rejects tampered ciphertext (GCM auth tag)', async () => {
		const { generateTotpSecret, encryptTotpSecret, decryptTotpSecret } = await loadTotp();
		const parts = encryptTotpSecret(generateTotpSecret()).split(':');
		parts[3] = Buffer.from('tampered-ciphertext').toString('base64');

		expect(() => decryptTotpSecret(parts.join(':'))).toThrow();
	});

	it('validates a live code generated from the same secret', async () => {
		const { generateTotpSecret, isValidOtpCode } = await loadTotp();
		const OTPAuth = await import('otpauth');
		const secret = generateTotpSecret();
		const liveCode = new OTPAuth.TOTP({
			secret: OTPAuth.Secret.fromBase32(secret),
			digits: 6,
			period: 30,
			algorithm: 'SHA1',
		}).generate();

		expect(isValidOtpCode(secret, liveCode)).toBe(true);
	});

	it('does not accept a code generated from a different secret', async () => {
		const { generateTotpSecret, isValidOtpCode } = await loadTotp();
		const OTPAuth = await import('otpauth');
		const otherSecret = generateTotpSecret();
		const codeForOther = new OTPAuth.TOTP({
			secret: OTPAuth.Secret.fromBase32(otherSecret),
			digits: 6,
			period: 30,
			algorithm: 'SHA1',
		}).generate();

		// A code valid for one user's secret must not validate against a different secret —
		// this is the property that was missing when every account shared one global secret.
		let ownSecret = generateTotpSecret();
		while (ownSecret === otherSecret) ownSecret = generateTotpSecret();

		expect(isValidOtpCode(ownSecret, codeForOther)).toBe(false);
	});
});
