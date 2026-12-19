import { buildCommitUrl, buildPullRequestUrl } from '../../shared/helpers/changelog';
import type {
	TChangelogCategory,
	TChangelogDocument,
	TChangelogEntry,
	TChangelogRelease,
} from '../../shared/types/changelog';

const CATEGORY_SECTION_ORDER: readonly { category: TChangelogCategory; heading: string }[] = [
	{ category: 'breaking', heading: 'Breaking Changes' },
	{ category: 'security', heading: 'Security' },
	{ category: 'feature', heading: 'Features' },
	{ category: 'fix', heading: 'Bug Fixes' },
	{ category: 'patch', heading: 'Patches & Improvements' },
];

const MARKDOWN_SPECIAL_CHARS_REGEX = /([\\`*_[\]<>~|])/g;

export const escapeMarkdownText = (text: string): string => {
	return text
		.replace(MARKDOWN_SPECIAL_CHARS_REGEX, '\\$1')
		.replace(/^(\s*)(#{1,6})(\s)/gm, '$1\\$2$3');
};

const formatAudienceTag = (audience: TChangelogEntry['audience']): string => {
	if (audience === 'admin') return '**[Admin]** ';
	if (audience === 'moderator') return '**[Moderator]** ';
	return '';
};

const formatEntryLine = (entry: TChangelogEntry, repositoryUrl: string): string => {
	const shortCommit = entry.commit.slice(0, 7);
	const commitLink = `[\`${shortCommit}\`](${buildCommitUrl(repositoryUrl, entry.commit)})`;
	const prLink = entry.pr
		? ` ([#${entry.pr}](${buildPullRequestUrl(repositoryUrl, entry.pr)}))`
		: '';
	const safeDescription = escapeMarkdownText(entry.description.replace(/\r?\n/g, ' '));
	return `- ${formatAudienceTag(entry.audience)}${safeDescription} (${commitLink})${prLink}`;
};

export const renderReleaseMarkdown = (
	release: TChangelogRelease,
	repositoryUrl: string,
): string => {
	const lines: string[] = [];
	const titleSuffix = release.title
		? ` — ${escapeMarkdownText(release.title.replace(/\r?\n/g, ' '))}`
		: '';
	lines.push(`## [${release.version}] - ${release.date}${titleSuffix}`);
	lines.push('');

	if (release.summary) {
		lines.push(escapeMarkdownText(release.summary));
		lines.push('');
	}

	for (const { category, heading } of CATEGORY_SECTION_ORDER) {
		const categoryEntries = release.entries.filter((entry) => entry.category === category);
		if (categoryEntries.length === 0) continue;

		lines.push(`### ${heading}`);
		lines.push('');
		for (const entry of categoryEntries) {
			lines.push(formatEntryLine(entry, repositoryUrl));
		}
		lines.push('');
	}

	return lines.join('\n').trimEnd();
};

export const renderChangelogMarkdown = (document: TChangelogDocument): string => {
	const lines: string[] = [
		'<!-- AUTO-GENERATED FILE: Do not edit directly. Update changelog.yaml and run `pnpm changelog:render`. -->',
		'',
		'# Changelog',
		'',
		'All notable changes to Dexbooru Web are documented here. This project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).',
		'',
	];

	const renderedReleases = document.releases.map((release) =>
		renderReleaseMarkdown(release, document.repositoryUrl),
	);

	lines.push(renderedReleases.join('\n\n'));
	lines.push('');

	return lines.join('\n');
};
