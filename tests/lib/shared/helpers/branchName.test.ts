import { describe, expect, it } from 'vitest';
import { ALLOWED_BRANCH_PREFIXES, validateBranchName } from '#lib/shared/helpers/branchName.ts';
import { extractPrePushDestinationBranches } from '../../../../scripts/git/validateBranchName';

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

describe('extractPrePushDestinationBranches', () => {
	it('extracts remote branch destinations while skipping deletions and tags', () => {
		const stdin = [
			'refs/heads/feat/local-name 1111111111111111111111111111111111111111 refs/heads/feat/remote-name 0000000000000000000000000000000000000000',
			'(delete) 0000000000000000000000000000000000000000 refs/heads/bad_deleted_branch 2222222222222222222222222222222222222222',
			'refs/tags/v1.0.0 3333333333333333333333333333333333333333 refs/tags/v1.0.0 0000000000000000000000000000000000000000',
			'refs/heads/fix/second 4444444444444444444444444444444444444444 refs/heads/fix/second 5555555555555555555555555555555555555555',
		].join('\n');

		expect(extractPrePushDestinationBranches(stdin)).toEqual(['feat/remote-name', 'fix/second']);
	});

	it('returns an empty array for empty stdin', () => {
		expect(extractPrePushDestinationBranches('')).toEqual([]);
	});
});
