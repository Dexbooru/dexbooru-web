import { describe, expect, it, vi } from 'vitest';
import { decryptTotpSecret, encryptTotpSecret } from '#lib/server/helpers/totp.ts';

vi.unmock('#lib/server/helpers/totp.ts');
vi.mock('#lib/server/runtimeEnv.ts', () => ({ OTP_PRIVATE_KEY: '' }));

describe('TOTP secret encryption with an unset key', () => {
	it('refuses to encrypt when OTP_PRIVATE_KEY is empty', () => {
		expect(() => encryptTotpSecret('JBSWY3DPEHPK3PXP')).toThrow(/OTP_PRIVATE_KEY/);
	});

	it('refuses to decrypt when OTP_PRIVATE_KEY is empty', () => {
		expect(() => decryptTotpSecret('v1:aa:bb:cc')).toThrow(/OTP_PRIVATE_KEY/);
	});
});
