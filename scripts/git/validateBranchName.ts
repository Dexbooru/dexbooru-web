import { execFileSync } from 'node:child_process';
import { validateBranchName } from '../../src/lib/shared/helpers/branchName';

const resolveBranchName = (): string => {
	const argBranch = process.argv[2]?.trim();
	if (argBranch) return argBranch;

	const envBranch = process.env.GITHUB_HEAD_REF?.trim();
	if (envBranch) return envBranch;

	return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
		encoding: 'utf8',
	}).trim();
};

const main = () => {
	const branchName = resolveBranchName();

	if (branchName === 'HEAD') {
		process.stdout.write('Detached HEAD detected; skipping branch name validation.\n');
		return;
	}

	const result = validateBranchName(branchName);
	if (!result.valid) {
		process.stderr.write(`Invalid branch name: ${result.reason}\n`);
		process.exit(1);
	}

	process.stdout.write(`Branch name "${branchName}" is valid.\n`);
};

main();
