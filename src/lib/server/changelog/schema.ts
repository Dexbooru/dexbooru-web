import { z } from 'zod';
import { compareSemver, SEMVER_REGEX } from '../../shared/helpers/semver';
import {
	CHANGELOG_AUDIENCES,
	CHANGELOG_CATEGORIES,
	type TChangelogDocument,
} from '../../shared/types/changelog';

export const COMMIT_SHA_REGEX = /^[0-9a-f]{7,40}$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HTML_TAG_REGEX = /<\/?[a-z][^>]*>/i;

const isValidIsoDate = (value: string): boolean => {
	if (!ISO_DATE_REGEX.test(value)) return false;
	const parts = value.split('-').map(Number);
	const year = parts[0];
	const month = parts[1];
	const day = parts[2];
	if (year === undefined || month === undefined || day === undefined) return false;
	const parsed = new Date(Date.UTC(year, month - 1, day));
	return (
		parsed.getUTCFullYear() === year &&
		parsed.getUTCMonth() === month - 1 &&
		parsed.getUTCDate() === day
	);
};

const PlainTextString = (maxLength: number) =>
	z
		.string()
		.trim()
		.min(1)
		.max(maxLength)
		.refine((value) => !HTML_TAG_REGEX.test(value), {
			message: 'Raw HTML tags are not permitted in changelog text.',
		});

export const ChangelogEntrySchema = z.object({
	category: z.enum(CHANGELOG_CATEGORIES),
	audience: z.enum(CHANGELOG_AUDIENCES).default('all'),
	description: PlainTextString(500),
	commit: z.string().trim().regex(COMMIT_SHA_REGEX, {
		message: 'Commit must be a 7-40 character lowercase hexadecimal SHA.',
	}),
	pr: z.number().int().positive().optional(),
});

export const ChangelogReleaseSchema = z.object({
	version: z.string().trim().max(128).regex(SEMVER_REGEX, {
		message: 'Version must be a valid SemVer string (e.g. 1.0.0).',
	}),
	date: z.string().trim().refine(isValidIsoDate, {
		message: 'Date must be a valid ISO date in YYYY-MM-DD format.',
	}),
	title: PlainTextString(150).optional(),
	summary: PlainTextString(400).optional(),
	entries: z.array(ChangelogEntrySchema).min(1, {
		message: 'Each release must contain at least one changelog entry.',
	}),
});

export const ChangelogDocumentSchema = z
	.object({
		repositoryUrl: z.string().trim().url(),
		releases: z.array(ChangelogReleaseSchema).min(1, {
			message: 'Changelog must contain at least one release.',
		}),
	})
	.superRefine((document, ctx) => {
		const seenVersions = new Set<string>();

		for (let i = 0; i < document.releases.length; i++) {
			const release = document.releases[i];
			if (!release) continue;

			if (seenVersions.has(release.version)) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					path: ['releases', i, 'version'],
					message: `Duplicate release version "${release.version}".`,
				});
			}
			seenVersions.add(release.version);

			if (i > 0) {
				const previous = document.releases[i - 1];
				if (previous && compareSemver(previous.version, release.version) <= 0) {
					ctx.addIssue({
						code: z.ZodIssueCode.custom,
						path: ['releases', i, 'version'],
						message: `Releases must be sorted in strictly descending SemVer order ("${release.version}" cannot follow "${previous.version}").`,
					});
				}
			}
		}
	});

export const parseChangelogDocument = (raw: unknown): TChangelogDocument => {
	return ChangelogDocumentSchema.parse(raw);
};
