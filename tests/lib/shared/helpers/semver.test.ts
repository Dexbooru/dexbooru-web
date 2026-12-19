import { describe, expect, it } from 'vitest';
import { bumpSemver, compareSemver, isValidSemver, parseSemver } from '$lib/shared/helpers/semver';

describe('semver helpers', () => {
	describe('parseSemver & isValidSemver', () => {
		it('parses standard and prerelease versions', () => {
			expect(parseSemver('1.2.3')).toEqual({
				major: 1,
				minor: 2,
				patch: 3,
				prerelease: [],
			});
			expect(parseSemver('0.1.0-beta.2')).toEqual({
				major: 0,
				minor: 1,
				patch: 0,
				prerelease: ['beta', '2'],
			});
			expect(isValidSemver('10.20.30')).toBe(true);
		});

		it('rejects malformed versions', () => {
			for (const invalid of ['v1.0.0', '1.0', '01.0.0', '1.0.0+build', 'latest', '']) {
				expect(isValidSemver(invalid)).toBe(false);
				expect(parseSemver(invalid)).toBeNull();
			}
		});
	});

	describe('compareSemver', () => {
		it('compares major, minor, and patch numbers numerically', () => {
			expect(compareSemver('2.0.0', '1.9.9')).toBe(1);
			expect(compareSemver('1.10.0', '1.2.0')).toBe(1);
			expect(compareSemver('1.0.2', '1.0.10')).toBe(-1);
			expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
		});

		it('follows SemVer 2.0.0 prerelease precedence', () => {
			expect(compareSemver('1.0.0', '1.0.0-rc.1')).toBe(1);
			expect(compareSemver('1.0.0-alpha.2', '1.0.0-alpha.10')).toBe(-1);
			expect(compareSemver('1.0.0-1', '1.0.0-alpha')).toBe(-1);
			expect(compareSemver('1.0.0-alpha', '1.0.0-alpha.1')).toBe(-1);
		});

		it('throws on invalid version inputs', () => {
			expect(() => compareSemver('invalid', '1.0.0')).toThrow('Invalid SemVer string');
			expect(() => compareSemver('1.0.0', 'v1.0.0')).toThrow('Invalid SemVer string');
		});
	});

	describe('bumpSemver', () => {
		it('bumps major, minor, and patch cleanly', () => {
			expect(bumpSemver('1.2.3', 'patch')).toBe('1.2.4');
			expect(bumpSemver('1.2.3', 'minor')).toBe('1.3.0');
			expect(bumpSemver('1.2.3', 'major')).toBe('2.0.0');
		});

		it('throws when bumping an invalid version', () => {
			expect(() => bumpSemver('not-a-version', 'patch')).toThrow('Invalid SemVer string');
		});
	});
});
