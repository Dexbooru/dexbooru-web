import { describe, expect, it } from 'vitest';
import { ALLOWED_BRANCH_PREFIXES, validateBranchName } from '$lib/shared/helpers/branchName';

describe('validateBranchName', () => {
	it('accepts all allowed prefix branches with kebab-case slugs', () => {
		for (const prefix of ALLOWED_BRANCH_PREFIXES) {
			expect(validateBranchName(`${prefix}/add-changelog-system`)).toEqual({ valid: true });
		}
	});

	it('accepts exempt repository branches', () => {
		for (const exempt of [
			'main',
			'develop',
			'release/v1.0.0',
			'release/1.2.3',
			'dependabot/npm_and_yarn/vite-8.3.1',
		]) {
			expect(validateBranchName(exempt)).toEqual({ valid: true });
		}
	});

	it('rejects hotfix/ and unknown prefixes', () => {
		expect(validateBranchName('hotfix/urgent-bug').valid).toBe(false);
		expect(validateBranchName('bug/something').valid).toBe(false);
		expect(validateBranchName('feature/something').valid).toBe(false);
	});

	it('rejects malformed slugs and empty strings', () => {
		for (const invalid of [
			'',
			'   ',
			'feat/',
			'feat/UpperCase',
			'feat/snake_case',
			'feat/-leading-hyphen',
			'feat/trailing-hyphen-',
			'feat/double--hyphen',
			'no-prefix-at-all',
		]) {
			const result = validateBranchName(invalid);
			expect(result.valid).toBe(false);
		}
	});
});
