import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { validateBranchName } from '../../src/lib/shared/helpers/branchName';

const ZERO_OID_REGEX = /^0+$/;
const REFS_HEADS_PREFIX = 'refs/heads/';

export const extractPrePushDestinationBranches = (stdin: string): string[] => {
	const branches: string[] = [];

	for (const rawLine of stdin.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (!line) continue;
		const [, localOid, remoteRef] = line.split(/\s+/);
		if (!localOid || !remoteRef) continue;
		if (ZERO_OID_REGEX.test(localOid)) continue;
		if (!remoteRef.startsWith(REFS_HEADS_PREFIX)) continue;

		branches.push(remoteRef.slice(REFS_HEADS_PREFIX.length));
	}

	return branches;
};

const resolveBranchName = (args: string[]): string => {
	const argBranch = args.find((arg) => !arg.startsWith('--'))?.trim();
	if (argBranch) return argBranch;

	const envBranch = process.env.GITHUB_HEAD_REF?.trim();
	if (envBranch) return envBranch;

	return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
		encoding: 'utf8',
	}).trim();
};

const main = () => {
	const args = process.argv.slice(2);

	if (args.includes('--pre-push')) {
		const stdin = readFileSync(0, 'utf8');
		const destinationBranches = extractPrePushDestinationBranches(stdin);

		if (destinationBranches.length === 0) {
			return;
		}

		const failures: string[] = [];
		for (const branchName of destinationBranches) {
			const result = validateBranchName(branchName);
			if (!result.valid) {
				failures.push(result.reason);
			}
		}

		if (failures.length > 0) {
			for (const reason of failures) {
				process.stderr.write(`Invalid branch name: ${reason}\n`);
			}
			process.exit(1);
		}

		process.stdout.write(
			`Validated ${destinationBranches.length} destination branch(es): ${destinationBranches.join(', ')}.\n`,
		);
		return;
	}

	const branchName = resolveBranchName(args);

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

if (
	process.argv[1] &&
	path.resolve(process.argv[1]) === path.resolve('scripts/git/validateBranchName.ts')
) {
	main();
}
