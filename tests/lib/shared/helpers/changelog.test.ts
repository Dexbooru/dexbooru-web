import { describe, expect, it } from 'vitest';
import {
	buildCommitUrl,
	buildPullRequestUrl,
	filterChangelogReleasesByRole,
	getAllowedAudiencesForRole,
	getUnseenChangelogReleases,
	paginateChangelogReleases,
} from '#lib/shared/helpers/changelog.ts';
import type { TChangelogRelease } from '#lib/shared/types/changelog.ts';

const SAMPLE_RELEASES: TChangelogRelease[] = [
	{
		version: '1.2.1',
		date: '2026-12-20',
		entries: [
			{
				category: 'patch',
				audience: 'admin',
				description: 'Updated Coolify Dockerfile caching.',
				commit: 'aaaaaaa',
			},
		],
	},
	{
		version: '1.2.0',
		date: '2026-12-19',
		entries: [
			{
				category: 'feature',
				audience: 'all',
				description: 'Added global changelog viewer.',
				commit: 'bbbbbbb',
				pr: 42,
			},
			{
				category: 'patch',
				audience: 'moderator',
				description: 'Improved moderation queue keyboard navigation.',
				commit: 'ccccccc',
			},
		],
	},
	{
		version: '1.1.0',
		date: '2026-12-18',
		entries: [
			{
				category: 'fix',
				audience: 'all',
				description: 'Fixed upload button disabled state.',
				commit: 'ddddddd',
			},
		],
	},
];

describe('changelog helpers', () => {
	describe('getAllowedAudiencesForRole', () => {
		it('grants role-appropriate audiences', () => {
			expect(getAllowedAudiencesForRole(null)).toEqual(['all']);
			expect(getAllowedAudiencesForRole('USER')).toEqual(['all']);
			expect(getAllowedAudiencesForRole('MODERATOR')).toEqual(['all', 'moderator']);
			expect(getAllowedAudiencesForRole('OWNER')).toEqual(['all', 'moderator', 'admin']);
		});
	});

	describe('filterChangelogReleasesByRole', () => {
		it('omits admin-only releases for regular users and guests', () => {
			const userVisible = filterChangelogReleasesByRole(SAMPLE_RELEASES, 'USER');
			expect(userVisible.map((r) => r.version)).toEqual(['1.2.0', '1.1.0']);
			expect(userVisible[0]?.entries).toHaveLength(1);
			expect(userVisible[0]?.entries[0]?.audience).toBe('all');
		});

		it('includes moderator entries for MODERATOR and admin entries for OWNER', () => {
			const modVisible = filterChangelogReleasesByRole(SAMPLE_RELEASES, 'MODERATOR');
			expect(modVisible.map((r) => r.version)).toEqual(['1.2.0', '1.1.0']);
			expect(modVisible[0]?.entries).toHaveLength(2);

			const ownerVisible = filterChangelogReleasesByRole(SAMPLE_RELEASES, 'OWNER');
			expect(ownerVisible.map((r) => r.version)).toEqual(['1.2.1', '1.2.0', '1.1.0']);
		});

		it('applies category and audience filters', () => {
			const fixesOnly = filterChangelogReleasesByRole(SAMPLE_RELEASES, 'OWNER', {
				category: 'fix',
			});
			expect(fixesOnly.map((r) => r.version)).toEqual(['1.1.0']);

			const adminOnly = filterChangelogReleasesByRole(SAMPLE_RELEASES, 'OWNER', {
				audience: 'admin',
			});
			expect(adminOnly.map((r) => r.version)).toEqual(['1.2.1']);
		});
	});

	describe('paginateChangelogReleases', () => {
		it('paginates releases and slices the requested page', () => {
			const page1 = paginateChangelogReleases(SAMPLE_RELEASES, 1, 2);
			expect(page1.releases.map((r) => r.version)).toEqual(['1.2.1', '1.2.0']);
			expect(page1.page).toBe(1);
			expect(page1.limit).toBe(2);
			expect(page1.totalReleases).toBe(3);
			expect(page1.totalPages).toBe(2);

			const page2 = paginateChangelogReleases(SAMPLE_RELEASES, 2, 2);
			expect(page2.releases.map((r) => r.version)).toEqual(['1.1.0']);
			expect(page2.page).toBe(2);
		});

		it('clamps out-of-range pages only when clampPage is enabled', () => {
			const unclamped = paginateChangelogReleases(SAMPLE_RELEASES, 5, 2);
			expect(unclamped.page).toBe(5);
			expect(unclamped.releases).toEqual([]);

			const clamped = paginateChangelogReleases(SAMPLE_RELEASES, 5, 2, { clampPage: true });
			expect(clamped.page).toBe(2);
			expect(clamped.releases.map((r) => r.version)).toEqual(['1.1.0']);
		});

		it('returns totalPages=1 for empty release lists', () => {
			const empty = paginateChangelogReleases([], 3, 10, { clampPage: true });
			expect(empty).toEqual({
				releases: [],
				page: 1,
				limit: 10,
				totalReleases: 0,
				totalPages: 1,
			});
		});
	});

	describe('getUnseenChangelogReleases', () => {
		it('shows only the latest visible release when lastSeenVersion is null', () => {
			const userVisible = filterChangelogReleasesByRole(SAMPLE_RELEASES, 'USER');
			const result = getUnseenChangelogReleases(userVisible, null);

			expect(result.hasUnread).toBe(true);
			expect(result.totalUnseenCount).toBe(1);
			expect(result.unseenReleases.map((r) => r.version)).toEqual(['1.2.0']);
		});

		it('returns no unseen releases when normal user already saw 1.2.0 and 1.2.1 is admin-only', () => {
			const userVisible = filterChangelogReleasesByRole(SAMPLE_RELEASES, 'USER');
			const result = getUnseenChangelogReleases(userVisible, '1.2.0');

			expect(result.hasUnread).toBe(false);
			expect(result.totalUnseenCount).toBe(0);
			expect(result.unseenReleases).toEqual([]);
		});

		it('returns unseen admin-only release for OWNER when lastSeenVersion is 1.2.0', () => {
			const ownerVisible = filterChangelogReleasesByRole(SAMPLE_RELEASES, 'OWNER');
			const result = getUnseenChangelogReleases(ownerVisible, '1.2.0');

			expect(result.hasUnread).toBe(true);
			expect(result.totalUnseenCount).toBe(1);
			expect(result.unseenReleases.map((r) => r.version)).toEqual(['1.2.1']);
		});

		it('caps modal releases while preserving totalUnseenCount', () => {
			const ownerVisible = filterChangelogReleasesByRole(SAMPLE_RELEASES, 'OWNER');
			const result = getUnseenChangelogReleases(ownerVisible, '1.0.0', 2);

			expect(result.hasUnread).toBe(true);
			expect(result.totalUnseenCount).toBe(3);
			expect(result.unseenReleases.map((r) => r.version)).toEqual(['1.2.1', '1.2.0']);
		});

		it('handles empty release lists cleanly', () => {
			expect(getUnseenChangelogReleases([], null)).toEqual({
				unseenReleases: [],
				totalUnseenCount: 0,
				hasUnread: false,
			});
		});
	});

	describe('URL builders', () => {
		it('normalizes trailing slashes on repositoryUrl', () => {
			expect(buildCommitUrl('https://github.com/Dexbooru/dexbooru-web/', 'ff78ffa')).toBe(
				'https://github.com/Dexbooru/dexbooru-web/commit/ff78ffa',
			);
			expect(buildPullRequestUrl('https://github.com/Dexbooru/dexbooru-web', 32)).toBe(
				'https://github.com/Dexbooru/dexbooru-web/pull/32',
			);
		});
	});
});
