import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'yaml';
import { renderChangelogMarkdown } from '../../src/lib/server/changelog/renderMarkdown';
import { parseChangelogDocument } from '../../src/lib/server/changelog/schema';

const ROOT_DIR = process.cwd();
const CHANGELOG_YAML_PATH = path.resolve(ROOT_DIR, 'changelog.yaml');
const CHANGELOG_MD_PATH = path.resolve(ROOT_DIR, 'CHANGELOG.md');
const PACKAGE_JSON_PATH = path.resolve(ROOT_DIR, 'package.json');

const isShallowClone = (): boolean => {
	try {
		const output = execFileSync('git', ['rev-parse', '--is-shallow-repository'], {
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore'],
		}).trim();
		return output === 'true';
	} catch {
		return true;
	}
};

const verifyCommitExists = (sha: string): boolean => {
	try {
		execFileSync('git', ['cat-file', '-e', `${sha}^{commit}`], {
			stdio: ['ignore', 'ignore', 'ignore'],
		});
		return true;
	} catch {
		return false;
	}
};

const main = async () => {
	if (!existsSync(CHANGELOG_YAML_PATH)) {
		throw new Error(`Missing changelog.yaml at ${CHANGELOG_YAML_PATH}.`);
	}

	const rawYaml = await readFile(CHANGELOG_YAML_PATH, 'utf8');
	const document = parseChangelogDocument(parse(rawYaml));

	const packageJson = JSON.parse(await readFile(PACKAGE_JSON_PATH, 'utf8')) as {
		version?: string;
	};
	const latestVersion = document.releases[0]?.version;
	if (!latestVersion) {
		throw new Error('changelog.yaml must contain at least one release.');
	}

	if (packageJson.version !== latestVersion) {
		throw new Error(
			`Version mismatch: package.json has "${packageJson.version}" but latest changelog.yaml release is "${latestVersion}".`,
		);
	}

	const skipMarkdownCheck = process.argv.includes('--skip-markdown');
	if (!skipMarkdownCheck) {
		if (!existsSync(CHANGELOG_MD_PATH)) {
			throw new Error('CHANGELOG.md is missing. Run `pnpm changelog:render`.');
		}
		const expectedMarkdown = renderChangelogMarkdown(document);
		const actualMarkdown = await readFile(CHANGELOG_MD_PATH, 'utf8');
		if (actualMarkdown !== expectedMarkdown) {
			throw new Error(
				'CHANGELOG.md is out of sync with changelog.yaml. Run `pnpm changelog:render` and commit the result.',
			);
		}
	}

	const skipGitCheck = process.argv.includes('--skip-git');
	if (!skipGitCheck && !isShallowClone()) {
		const missingCommits: string[] = [];
		for (const release of document.releases) {
			for (const entry of release.entries) {
				if (!verifyCommitExists(entry.commit)) {
					missingCommits.push(`${release.version}: ${entry.commit}`);
				}
			}
		}

		if (missingCommits.length > 0) {
			throw new Error(
				`Referenced commit SHAs were not found in git history:\n- ${missingCommits.join('\n- ')}`,
			);
		}
	}

	process.stdout.write(
		`Changelog validated successfully (latest version: v${latestVersion}, ${document.releases.length} release(s)).\n`,
	);
};

main().catch((error) => {
	process.stderr.write(`Changelog validation failed: ${(error as Error).message}\n`);
	process.exit(1);
});
