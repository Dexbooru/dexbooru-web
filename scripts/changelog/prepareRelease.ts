import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import minimist from 'minimist';
import { parse, stringify } from 'yaml';
import { renderChangelogMarkdown } from '../../src/lib/server/changelog/renderMarkdown';
import { parseChangelogDocument } from '../../src/lib/server/changelog/schema';
import {
	bumpSemver,
	compareSemver,
	isValidSemver,
	type TSemverBump,
} from '../../src/lib/shared/helpers/semver';
import type {
	TChangelogAudience,
	TChangelogCategory,
	TChangelogEntry,
	TChangelogRelease,
} from '../../src/lib/shared/types/changelog';

const ROOT_DIR = process.cwd();
const CHANGELOG_YAML_PATH = path.resolve(ROOT_DIR, 'changelog.yaml');
const CHANGELOG_MD_PATH = path.resolve(ROOT_DIR, 'CHANGELOG.md');
const PACKAGE_JSON_PATH = path.resolve(ROOT_DIR, 'package.json');

const CONVENTIONAL_PREFIX_REGEX =
	/^(feat|fix|security|perf|refactor|chore|docs|test|ci|revert)(?:\([^)]+\))?(!)?:\s*(.+)$/i;
const PR_NUMBER_SUFFIX_REGEX = /\s*\(#(\d+)\)\s*$/;
const MERGE_PR_SUBJECT_REGEX = /^Merge pull request #(\d+)\b/i;
const SKIPPED_COMMIT_PREFIXES = new Set(['docs', 'test']);

export type TGitCommitRecord = {
	sha: string;
	subject: string;
	body?: string;
};

export const parseCommitToEntry = (commit: TGitCommitRecord): TChangelogEntry | null => {
	const rawSubject = commit.subject.trim();
	if (!rawSubject) return null;

	let pr: number | undefined;
	let cleaned = rawSubject;

	// Standard GitHub merge commits place the PR title in the commit body rather than %s.
	const mergeMatch = MERGE_PR_SUBJECT_REGEX.exec(rawSubject);
	if (mergeMatch) {
		pr = Number(mergeMatch[1]);
		const firstBodyLine = (commit.body ?? '')
			.split(/\r?\n/)
			.map((line) => line.trim())
			.find((line) => line.length > 0);
		if (firstBodyLine) {
			cleaned = firstBodyLine;
		}
	}

	if (/^chore\(release\):/i.test(cleaned)) return null;

	const prMatch = PR_NUMBER_SUFFIX_REGEX.exec(cleaned);
	if (prMatch) {
		pr = pr ?? Number(prMatch[1]);
		cleaned = cleaned.replace(PR_NUMBER_SUFFIX_REGEX, '').trim();
	}

	let category: TChangelogCategory = 'patch';
	let audience: TChangelogAudience = 'all';
	let description = cleaned;

	const conventionalMatch = CONVENTIONAL_PREFIX_REGEX.exec(cleaned);
	if (conventionalMatch && conventionalMatch[1] && conventionalMatch[3]) {
		const type = conventionalMatch[1].toLowerCase();
		const isBreaking = Boolean(conventionalMatch[2]);
		description = conventionalMatch[3].trim();

		if (!isBreaking && SKIPPED_COMMIT_PREFIXES.has(type)) {
			return null;
		}

		if (isBreaking) {
			category = 'breaking';
		} else if (type === 'feat') {
			category = 'feature';
		} else if (type === 'fix' || type === 'revert') {
			category = 'fix';
		} else if (type === 'security') {
			category = 'security';
		} else {
			category = 'patch';
		}

		if (type === 'ci' || type === 'chore') {
			audience = 'admin';
		}
	}

	const firstChar = description[0];
	const capitalizedDescription =
		firstChar !== undefined ? firstChar.toUpperCase() + description.slice(1) : description;

	return {
		category,
		audience,
		description: capitalizedDescription.endsWith('.')
			? capitalizedDescription
			: `${capitalizedDescription}.`,
		commit: commit.sha.slice(0, 7),
		...(pr !== undefined ? { pr } : {}),
	};
};

export const inferSemverBumpFromEntries = (entries: readonly TChangelogEntry[]): TSemverBump => {
	if (entries.some((entry) => entry.category === 'breaking')) return 'major';
	if (entries.some((entry) => entry.category === 'feature')) return 'minor';
	return 'patch';
};

const getLatestSemverTag = (): string | null => {
	try {
		const rawTags = execFileSync('git', ['tag', '--list', '--merged', 'HEAD', 'v*'], {
			encoding: 'utf8',
		}).trim();
		if (!rawTags) return null;

		const validTags = rawTags
			.split('\n')
			.map((tag) => tag.trim())
			.filter((tag) => isValidSemver(tag.replace(/^v/, '')))
			.sort((a, b) => compareSemver(b.replace(/^v/, ''), a.replace(/^v/, '')));

		return validTags[0] ?? null;
	} catch {
		return null;
	}
};

const readFirstParentCommits = (sinceRef: string | null): TGitCommitRecord[] => {
	const range = sinceRef ? `${sinceRef}..HEAD` : 'HEAD';
	const rawOutput = execFileSync(
		'git',
		['log', '--first-parent', '--no-decorate', '--format=%H%x1f%s%x1f%b%x1e', range],
		{ encoding: 'utf8' },
	);

	if (!rawOutput.trim()) return [];

	return rawOutput
		.split('\x1e')
		.map((record) => {
			const trimmedRecord = record.replace(/^\r?\n/, '');
			if (!trimmedRecord) return { sha: '', subject: '', body: '' };
			const [sha, subject, body] = trimmedRecord.split('\x1f');
			return {
				sha: sha?.trim() ?? '',
				subject: subject?.trim() ?? '',
				body: body?.trim() ?? '',
			};
		})
		.filter((item) => item.sha.length >= 7 && item.subject.length > 0);
};

const formatTodayIsoDate = (): string => {
	return new Date().toISOString().slice(0, 10);
};

const main = async () => {
	const args = minimist(process.argv.slice(2), {
		string: ['bump', 'since', 'version', 'title', 'summary', 'date'],
		boolean: ['dry-run'],
		default: { bump: 'auto', 'dry-run': false },
	});

	const rawYaml = await readFile(CHANGELOG_YAML_PATH, 'utf8');
	const document = parseChangelogDocument(parse(rawYaml));
	const currentVersion = document.releases[0]?.version;
	if (!currentVersion) {
		throw new Error('changelog.yaml must contain at least one release.');
	}

	const sinceRef = (args.since as string | undefined)?.trim() || getLatestSemverTag();
	const commits = readFirstParentCommits(sinceRef);
	const entries = commits
		.map(parseCommitToEntry)
		.filter((entry): entry is TChangelogEntry => entry !== null);

	if (entries.length === 0) {
		process.stdout.write(
			`${
				sinceRef
					? `No releasable commits found since ${sinceRef}.`
					: 'No releasable commits found on HEAD.'
			}\n`,
		);
		return;
	}

	const requestedBump = (args.bump as string).trim().toLowerCase();
	let nextVersion: string;
	if (args.version) {
		const explicit = String(args.version).replace(/^v/, '').trim();
		if (!isValidSemver(explicit)) {
			throw new Error(`Invalid explicit --version value: "${explicit}"`);
		}
		if (compareSemver(explicit, currentVersion) <= 0) {
			throw new Error(
				`Explicit --version "${explicit}" must be greater than current version "${currentVersion}".`,
			);
		}
		nextVersion = explicit;
	} else {
		const bump: TSemverBump =
			requestedBump === 'auto'
				? inferSemverBumpFromEntries(entries)
				: requestedBump === 'major' || requestedBump === 'minor' || requestedBump === 'patch'
					? requestedBump
					: (() => {
							throw new Error(
								`Invalid --bump value "${requestedBump}". Expected auto, major, minor, or patch.`,
							);
						})();
		nextVersion = bumpSemver(currentVersion, bump);
	}

	const nextRelease: TChangelogRelease = {
		version: nextVersion,
		date: (args.date as string | undefined)?.trim() || formatTodayIsoDate(),
		...(args.title ? { title: String(args.title).trim() } : {}),
		...(args.summary ? { summary: String(args.summary).trim() } : {}),
		entries,
	};

	const updatedDocument = parseChangelogDocument({
		...document,
		releases: [nextRelease, ...document.releases],
	});

	if (args['dry-run']) {
		process.stdout.write(`${stringify(nextRelease, { lineWidth: 100 })}\n`);
		return;
	}

	await writeFile(CHANGELOG_YAML_PATH, stringify(updatedDocument, { lineWidth: 100 }), 'utf8');

	const rawPackageJson = await readFile(PACKAGE_JSON_PATH, 'utf8');
	const updatedPackageJson = rawPackageJson.replace(
		/("version"\s*:\s*")[^"]+(")/,
		`$1${nextVersion}$2`,
	);
	await writeFile(PACKAGE_JSON_PATH, updatedPackageJson, 'utf8');

	await writeFile(CHANGELOG_MD_PATH, renderChangelogMarkdown(updatedDocument), 'utf8');

	process.stdout.write(
		`Prepared release v${nextVersion} with ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}. Review changelog.yaml, then run \`pnpm changelog:render && pnpm changelog:validate\`.\n`,
	);
};

if (
	process.argv[1] &&
	path.resolve(process.argv[1]) === path.resolve('scripts/changelog/prepareRelease.ts')
) {
	main().catch((error) => {
		process.stderr.write(`Failed to prepare release: ${(error as Error).message}\n`);
		process.exit(1);
	});
}
