import type { TRequestSchema } from '#lib/server/types/controllers.ts';
import {
	DEFAULT_CHANGELOG_PAGE_LIMIT,
	MAX_CHANGELOG_PAGE_LIMIT,
} from '#lib/server/constants/changelog.ts';
import { SEMVER_REGEX } from '#lib/shared/helpers/semver.ts';
import { CHANGELOG_AUDIENCES, CHANGELOG_CATEGORIES } from '#lib/shared/types/changelog.ts';
import { z } from 'zod';

export const GetChangelogSchema = {
	urlSearchParams: z.object({
		page: z.coerce.number().int().min(1).default(1),
		limit: z.coerce
			.number()
			.int()
			.min(1)
			.max(MAX_CHANGELOG_PAGE_LIMIT)
			.default(DEFAULT_CHANGELOG_PAGE_LIMIT),
		category: z.enum(CHANGELOG_CATEGORIES).optional(),
		audience: z.enum(CHANGELOG_AUDIENCES).optional(),
	}),
} satisfies TRequestSchema;

export const GetChangelogPageSchema = {
	urlSearchParams: z.object({
		page: z.coerce.number().int().min(1).catch(1),
		category: z.enum(CHANGELOG_CATEGORIES).optional().catch(undefined),
		audience: z.enum(CHANGELOG_AUDIENCES).optional().catch(undefined),
	}),
} satisfies TRequestSchema;

export const MarkChangelogSeenSchema = {
	body: z.object({
		version: z.string().trim().max(128).regex(SEMVER_REGEX, {
			message: 'Version must be a valid SemVer string (e.g. 1.0.0).',
		}),
	}),
} satisfies TRequestSchema;
