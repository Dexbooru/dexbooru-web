import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('password helpers (actual implementation)', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('generateRandomPassword returns correct length and printable ASCII', async () => {
		const { generateRandomPassword } = await vi.importActual<
			typeof import('#lib/server/helpers/password.ts')
		>('#lib/server/helpers/password.ts');

		const pwd = generateRandomPassword(24);
		expect(pwd).toHaveLength(24);
		for (const ch of pwd) {
			const code = ch.charCodeAt(0);
			expect(code).toBeGreaterThanOrEqual(33);
			expect(code).toBeLessThanOrEqual(126);
		}
	});

	it('generateRandomPassword uses crypto.getRandomValues', async () => {
		const spy = vi.spyOn(crypto, 'getRandomValues').mockImplementation((arr) => {
			(arr as Uint8Array).fill(0);
			return arr;
		});
		const { generateRandomPassword } = await vi.importActual<
			typeof import('#lib/server/helpers/password.ts')
		>('#lib/server/helpers/password.ts');

		generateRandomPassword(8);

		expect(spy).toHaveBeenCalled();
	});

	it('hashPassword and doPasswordsMatch round-trip', async () => {
		const { hashPassword, doPasswordsMatch } = await vi.importActual<
			typeof import('#lib/server/helpers/password.ts')
		>('#lib/server/helpers/password.ts');

		const hashed = await hashPassword('Secret123!');
		expect(await doPasswordsMatch('Secret123!', hashed)).toBe(true);
	});

	it('doPasswordsMatch rejects wrong password', async () => {
		const { hashPassword, doPasswordsMatch } = await vi.importActual<
			typeof import('#lib/server/helpers/password.ts')
		>('#lib/server/helpers/password.ts');

		const hashed = await hashPassword('Secret123!');
		expect(await doPasswordsMatch('WrongPassword', hashed)).toBe(false);
	});
});
