export const ALLOWED_BRANCH_PREFIXES = [
	'feat',
	'fix',
	'security',
	'perf',
	'refactor',
	'chore',
	'docs',
	'test',
	'ci',
	'revert',
] as const;

export type TAllowedBranchPrefix = (typeof ALLOWED_BRANCH_PREFIXES)[number];

export const BRANCH_NAME_REGEX =
	/^(main|develop|dependabot\/.+|release\/v?\d+\.\d+\.\d+|(feat|fix|security|perf|refactor|chore|docs|test|ci|revert)\/[a-z0-9]+(?:-[a-z0-9]+)*)$/;

export type TBranchNameValidationResult = { valid: true } | { valid: false; reason: string };

export const validateBranchName = (branchName: string): TBranchNameValidationResult => {
	const trimmed = branchName.trim();
	if (!trimmed) {
		return {
			valid: false,
			reason: 'Branch name must not be empty.',
		};
	}

	if (BRANCH_NAME_REGEX.test(trimmed)) {
		return { valid: true };
	}

	return {
		valid: false,
		reason: `Branch "${trimmed}" does not follow <prefix>/<kebab-case-slug>. Allowed prefixes: ${ALLOWED_BRANCH_PREFIXES.join(', ')} (or exempt branches: main, develop, release/vX.Y.Z, dependabot/*). Examples: feat/changelog-modal, fix/login-redirect.`,
	};
};
