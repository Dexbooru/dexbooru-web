import type { $Enums } from '#generated/prisma/client.ts';
import type { TChangelogAudience, TChangelogCategory, TChangelogRelease } from '../types/changelog';
import { compareSemver, isValidSemver } from './semver';

export const DEFAULT_MAX_MODAL_CHANGELOG_RELEASES = 5;

export const CHANGELOG_CATEGORY_LABELS: Record<TChangelogCategory, string> = {
	feature: 'Feature',
	fix: 'Bug Fix',
	patch: 'Patch',
	security: 'Security',
	breaking: 'Breaking',
};

export const CHANGELOG_AUDIENCE_LABELS: Record<TChangelogAudience, string> = {
	all: 'Everyone',
	moderator: 'Moderator',
	admin: 'Admin',
};

export const getAllowedAudiencesForRole = (
	role: $Enums.UserRole | null | undefined,
): readonly TChangelogAudience[] => {
	if (role === 'OWNER') {
		return ['all', 'moderator', 'admin'];
	}
	if (role === 'MODERATOR') {
		return ['all', 'moderator'];
	}
	return ['all'];
};

export const filterChangelogReleasesByRole = (
	releases: readonly TChangelogRelease[],
	role: $Enums.UserRole | null | undefined,
	filters?: {
		category?: TChangelogCategory;
		audience?: TChangelogAudience;
	},
): TChangelogRelease[] => {
	const allowedAudiences = new Set(getAllowedAudiencesForRole(role));
	const filtered: TChangelogRelease[] = [];

	for (const release of releases) {
		const entries = release.entries.filter((entry) => {
			if (!allowedAudiences.has(entry.audience)) return false;
			if (filters?.category && entry.category !== filters.category) return false;
			if (filters?.audience && entry.audience !== filters.audience) return false;
			return true;
		});

		if (entries.length > 0) {
			filtered.push({
				...release,
				entries,
			});
		}
	}

	return filtered;
};

export const paginateChangelogReleases = (
	releases: readonly TChangelogRelease[],
	page: number,
	limit: number,
	options?: { clampPage?: boolean },
): {
	releases: TChangelogRelease[];
	page: number;
	limit: number;
	totalReleases: number;
	totalPages: number;
} => {
	const totalReleases = releases.length;
	const totalPages = Math.max(1, Math.ceil(totalReleases / limit));
	const resolvedPage = options?.clampPage ? Math.min(page, totalPages) : page;
	const startIndex = (resolvedPage - 1) * limit;

	return {
		releases: releases.slice(startIndex, startIndex + limit),
		page: resolvedPage,
		limit,
		totalReleases,
		totalPages,
	};
};

export const getUnseenChangelogReleases = (
	visibleReleases: readonly TChangelogRelease[],
	lastSeenVersion: string | null | undefined,
	maxModalReleases: number = DEFAULT_MAX_MODAL_CHANGELOG_RELEASES,
): {
	unseenReleases: TChangelogRelease[];
	totalUnseenCount: number;
	hasUnread: boolean;
} => {
	if (visibleReleases.length === 0) {
		return {
			unseenReleases: [],
			totalUnseenCount: 0,
			hasUnread: false,
		};
	}

	if (!lastSeenVersion || !isValidSemver(lastSeenVersion)) {
		const latest = visibleReleases[0];
		if (!latest) {
			return { unseenReleases: [], totalUnseenCount: 0, hasUnread: false };
		}
		return {
			unseenReleases: [latest],
			totalUnseenCount: 1,
			hasUnread: true,
		};
	}

	const allUnseen = visibleReleases.filter(
		(release) => compareSemver(release.version, lastSeenVersion) > 0,
	);

	return {
		unseenReleases: allUnseen.slice(0, maxModalReleases),
		totalUnseenCount: allUnseen.length,
		hasUnread: allUnseen.length > 0,
	};
};

export const buildCommitUrl = (repositoryUrl: string, commit: string): string => {
	const normalizedBase = repositoryUrl.replace(/\/+$/, '');
	return `${normalizedBase}/commit/${commit}`;
};

export const buildPullRequestUrl = (repositoryUrl: string, pr: number): string => {
	const normalizedBase = repositoryUrl.replace(/\/+$/, '');
	return `${normalizedBase}/pull/${pr}`;
};
