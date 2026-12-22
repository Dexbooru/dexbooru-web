import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
	clearChangelogCache,
	getCurrentAppVersion,
	getLatestReleaseVersion,
	loadChangelogDocument,
} from '#lib/server/changelog/load.ts';
import {
	escapeMarkdownText,
	renderChangelogMarkdown,
} from '#lib/server/changelog/renderMarkdown.ts';
import { parseChangelogDocument } from '#lib/server/changelog/schema.ts';
import {
	inferSemverBumpFromEntries,
	parseCommitToEntry,
} from '../../../../scripts/changelog/prepareRelease';

describe('changelog server schema, loader, markdown renderer, and release helpers', () => {
	const tempDirs: string[] = [];

	afterEach(() => {
		clearChangelogCache();
		for (const dir of tempDirs.splice(0)) {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it('parses valid changelog documents and applies default audience', () => {
		const doc = parseChangelogDocument({
			repositoryUrl: 'https://github.com/Dexbooru/dexbooru-web',
			releases: [
				{
					version: '1.1.0',
					date: '2026-12-19',
					entries: [
						{
							category: 'feature',
							description: 'Added changelog modal.',
							commit: 'abcdef1',
							pr: 40,
						},
					],
				},
				{
					version: '1.0.0',
					date: '2026-12-18',
					entries: [
						{
							category: 'fix',
							audience: 'admin',
							description: 'Fixed Docker build.',
							commit: '1234567',
						},
					],
				},
			],
		});

		expect(doc.releases[0]?.entries[0]?.audience).toBe('all');
		expect(doc.releases[1]?.entries[0]?.audience).toBe('admin');
	});

	it('rejects duplicate versions, unsorted versions, invalid dates, raw HTML, and bad SHAs', () => {
		const base = {
			repositoryUrl: 'https://github.com/Dexbooru/dexbooru-web',
		};

		expect(() =>
			parseChangelogDocument({
				...base,
				releases: [
					{
						version: '1.0.0',
						date: '2026-12-18',
						entries: [{ category: 'fix', description: 'First.', commit: 'abcdef1' }],
					},
					{
						version: '1.1.0',
						date: '2026-12-19',
						entries: [{ category: 'feature', description: 'Second.', commit: 'abcdef2' }],
					},
				],
			}),
		).toThrow(/descending SemVer/);

		expect(() =>
			parseChangelogDocument({
				...base,
				releases: [
					{
						version: '1.0.0',
						date: '2026-02-30',
						entries: [{ category: 'fix', description: 'Bad date.', commit: 'abcdef1' }],
					},
				],
			}),
		).toThrow(/ISO date/);

		expect(() =>
			parseChangelogDocument({
				...base,
				releases: [
					{
						version: '1.0.0',
						date: '2026-12-18',
						entries: [
							{
								category: 'fix',
								description: 'Contains <script>alert(1)</script> tag.',
								commit: 'abcdef1',
							},
						],
					},
				],
			}),
		).toThrow(/Raw HTML/);

		expect(() =>
			parseChangelogDocument({
				...base,
				releases: [
					{
						version: '1.0.0',
						date: '2026-12-18',
						entries: [{ category: 'fix', description: 'Bad SHA.', commit: 'NOT_A_SHA' }],
					},
				],
			}),
		).toThrow(/hexadecimal SHA/);
	});

	it('renders deterministic Markdown with category headings and links', () => {
		const doc = parseChangelogDocument({
			repositoryUrl: 'https://github.com/Dexbooru/dexbooru-web',
			releases: [
				{
					version: '1.0.0',
					date: '2026-12-18',
					title: 'Initial Release',
					summary: 'Baseline release.',
					entries: [
						{
							category: 'feature',
							audience: 'all',
							description: 'Added SauceNAO suggestions.',
							commit: 'ff78ffa',
							pr: 32,
						},
						{
							category: 'patch',
							audience: 'admin',
							description: 'Improved Dockerfile caching.',
							commit: '34b958f',
						},
					],
				},
			],
		});

		const md = renderChangelogMarkdown(doc);
		expect(md).toContain('AUTO-GENERATED FILE');
		expect(md).toContain('## [1.0.0] - 2026-12-18 — Initial Release');
		expect(md).toContain('### Features');
		expect(md).toContain(
			'- Added SauceNAO suggestions. ([`ff78ffa`](https://github.com/Dexbooru/dexbooru-web/commit/ff78ffa)) ([#32](https://github.com/Dexbooru/dexbooru-web/pull/32))',
		);
		expect(md).toContain('**[Admin]** Improved Dockerfile caching.');
	});

	it('escapes Markdown syntax in plain-text title, summary, and description without altering generated links', () => {
		expect(escapeMarkdownText('Fix __filename__ *bold* `code` [link](url) ~del~ a | b')).toBe(
			'Fix \\_\\_filename\\_\\_ \\*bold\\* \\`code\\` \\[link\\](url) \\~del\\~ a \\| b',
		);
		expect(escapeMarkdownText('# Heading line')).toBe('\\# Heading line');

		const doc = parseChangelogDocument({
			repositoryUrl: 'https://github.com/Dexbooru/dexbooru-web',
			releases: [
				{
					version: '1.0.1',
					date: '2026-12-19',
					title: 'Fix __filename__ & *glob*',
					summary: '# Not a heading with [raw](https://example.com)',
					entries: [
						{
							category: 'fix',
							audience: 'moderator',
							description: 'Escaped __proto__ and `backticks` in parser.',
							commit: 'abcdef1',
							pr: 45,
						},
					],
				},
			],
		});

		const md = renderChangelogMarkdown(doc);
		expect(md).toContain('## [1.0.1] - 2026-12-19 — Fix \\_\\_filename\\_\\_ & \\*glob\\*');
		expect(md).toContain('\\# Not a heading with \\[raw\\](https://example.com)');
		expect(md).toContain(
			'- **[Moderator]** Escaped \\_\\_proto\\_\\_ and \\`backticks\\` in parser. ([`abcdef1`](https://github.com/Dexbooru/dexbooru-web/commit/abcdef1)) ([#45](https://github.com/Dexbooru/dexbooru-web/pull/45))',
		);
	});

	it('loads and caches changelog.yaml from disk and throws if missing', () => {
		const dir = mkdtempSync(path.join(tmpdir(), 'dexbooru-changelog-'));
		tempDirs.push(dir);
		const filePath = path.join(dir, 'changelog.yaml');
		writeFileSync(
			filePath,
			`repositoryUrl: https://github.com/Dexbooru/dexbooru-web
releases:
  - version: 2.3.4
    date: "2026-12-20"
    entries:
      - category: feature
        description: "Test release entry."
        commit: abcdef1
`,
		);

		const first = loadChangelogDocument(filePath);
		const second = loadChangelogDocument(filePath);
		expect(first).toBe(second);
		expect(getCurrentAppVersion(filePath)).toBe('2.3.4');

		clearChangelogCache();
		expect(() => loadChangelogDocument(path.join(dir, 'missing.yaml'))).toThrow(
			/Changelog file not found/,
		);
		expect(() =>
			getLatestReleaseVersion({
				repositoryUrl: 'https://github.com/Dexbooru/dexbooru-web',
				releases: [],
			}),
		).toThrow(/contains no releases/);
	});

	it('parses conventional commits and infers SemVer bumps for release drafting', () => {
		const featEntry = parseCommitToEntry({
			sha: 'ff78ffa1234567890',
			subject: 'feat(upload): add SauceNAO suggestions (#32)',
		});
		expect(featEntry).toEqual({
			category: 'feature',
			audience: 'all',
			description: 'Add SauceNAO suggestions.',
			commit: 'ff78ffa',
			pr: 32,
		});

		const ciEntry = parseCommitToEntry({
			sha: '1234567890abcdef',
			subject: 'ci: add changelog validation step',
		});
		expect(ciEntry?.audience).toBe('admin');
		expect(ciEntry?.category).toBe('patch');

		const breakingEntry = parseCommitToEntry({
			sha: '9999999abcdef',
			subject: 'feat!: drop legacy v0 API',
		});
		expect(breakingEntry?.category).toBe('breaking');

		expect(parseCommitToEntry({ sha: 'aaaaaaa', subject: 'docs: update readme' })).toBeNull();
		expect(parseCommitToEntry({ sha: 'bbbbbbb', subject: 'chore(release): v1.0.0' })).toBeNull();

		expect(inferSemverBumpFromEntries([ciEntry!])).toBe('patch');
		expect(inferSemverBumpFromEntries([ciEntry!, featEntry!])).toBe('minor');
		expect(inferSemverBumpFromEntries([featEntry!, breakingEntry!])).toBe('major');
	});

	it('parses standard GitHub merge commits using the PR title from the commit body', () => {
		const mergeFeat = parseCommitToEntry({
			sha: 'deadbeef1234567890',
			subject: 'Merge pull request #42 from Dexbooru/feat/dark-mode',
			body: '\nfeat(ui): add dark mode toggle\n\nExtra PR description line.',
		});
		expect(mergeFeat).toEqual({
			category: 'feature',
			audience: 'all',
			description: 'Add dark mode toggle.',
			commit: 'deadbee',
			pr: 42,
		});

		const mergeBreaking = parseCommitToEntry({
			sha: 'cafebabe1234567890',
			subject: 'Merge pull request #43 from Dexbooru/feat/v2-api',
			body: 'feat!: remove deprecated v1 routes',
		});
		expect(mergeBreaking).toEqual({
			category: 'breaking',
			audience: 'all',
			description: 'Remove deprecated v1 routes.',
			commit: 'cafebab',
			pr: 43,
		});

		expect(
			parseCommitToEntry({
				sha: '1111111abcdef',
				subject: 'Merge pull request #44 from Dexbooru/docs/readme',
				body: 'docs: clarify local setup steps',
			}),
		).toBeNull();

		expect(
			parseCommitToEntry({
				sha: '2222222abcdef',
				subject: 'Merge pull request #45 from Dexbooru/release/v1.1.0',
				body: 'chore(release): v1.1.0',
			}),
		).toBeNull();
	});
});
