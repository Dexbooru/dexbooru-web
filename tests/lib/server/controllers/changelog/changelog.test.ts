import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	handleGetChangelog,
	handleGetChangelogPage,
	handleMarkChangelogSeen,
} from '#lib/server/controllers/changelog/index.ts';
import {
	GetChangelogPageSchema,
	GetChangelogSchema,
	MarkChangelogSeenSchema,
} from '#lib/server/controllers/request-schemas/changelog.ts';
import * as changelogLoad from '#lib/server/changelog/load.ts';
import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
import type {
	TChangelogPageData,
	TChangelogPaginatedResponse,
} from '#lib/shared/types/changelog.ts';
import {
	mockControllerHelpers,
	mockPreferenceActions,
	mockRedis,
	mockUserActions,
} from '../../../../mocks';

type TMockApiResult<T = unknown> = {
	status: number;
	message: string;
	data: T;
};

const FIXTURE_CHANGELOG_YAML = `repositoryUrl: https://github.com/Dexbooru/dexbooru-web
releases:
  - version: 1.1.0
    date: "2026-12-20"
    title: "Fixture Minor Release"
    entries:
      - category: feature
        audience: all
        description: "Added public fixture feature."
        commit: abcdef1
        pr: 40
      - category: feature
        audience: admin
        description: "Added admin fixture control."
        commit: abcdef2
      - category: security
        audience: all
        description: "Patched fixture security issue."
        commit: abcdef3
  - version: 1.0.0
    date: "2026-12-18"
    title: "Fixture Baseline Release"
    entries:
      - category: fix
        audience: all
        description: "Fixed baseline issue."
        commit: "1234567"
      - category: patch
        audience: moderator
        description: "Improved moderation queue."
        commit: "1234568"
`;

describe('changelog request schemas & controllers', () => {
	let tempDir: string;
	let originalChangelogYamlPath: string | undefined;

	beforeAll(() => {
		tempDir = mkdtempSync(path.join(tmpdir(), 'dexbooru-changelog-controller-'));
		const fixturePath = path.join(tempDir, 'changelog.yaml');
		writeFileSync(fixturePath, FIXTURE_CHANGELOG_YAML, 'utf8');
		originalChangelogYamlPath = process.env.CHANGELOG_YAML_PATH;
		process.env.CHANGELOG_YAML_PATH = fixturePath;
		changelogLoad.clearChangelogCache();
	});

	afterAll(() => {
		if (originalChangelogYamlPath === undefined) {
			delete process.env.CHANGELOG_YAML_PATH;
		} else {
			process.env.CHANGELOG_YAML_PATH = originalChangelogYamlPath;
		}
		changelogLoad.clearChangelogCache();
		rmSync(tempDir, { recursive: true, force: true });
	});

	beforeEach(() => {
		vi.clearAllMocks();
		changelogLoad.clearChangelogCache();
		mockRedis.incr.mockResolvedValue(1);
		mockRedis.pExpire.mockResolvedValue(1);
		mockRedis.pTTL.mockResolvedValue(60_000);
	});

	describe('request schemas', () => {
		it('applies defaults and validates GET /api/changelog query params', () => {
			const defaults = GetChangelogSchema.urlSearchParams.safeParse({});
			expect(defaults.success).toBe(true);
			if (defaults.success) {
				expect(defaults.data.page).toBe(1);
				expect(defaults.data.limit).toBe(10);
			}

			expect(
				GetChangelogSchema.urlSearchParams.safeParse({ category: 'security', audience: 'admin' })
					.success,
			).toBe(true);
			expect(GetChangelogSchema.urlSearchParams.safeParse({ category: 'invalid' }).success).toBe(
				false,
			);
			expect(GetChangelogSchema.urlSearchParams.safeParse({ limit: 500 }).success).toBe(false);
		});

		it('validates POST /api/users/self/changelog-seen body', () => {
			expect(MarkChangelogSeenSchema.body.safeParse({ version: '1.1.0' }).success).toBe(true);
			expect(MarkChangelogSeenSchema.body.safeParse({ version: 'v1.1.0' }).success).toBe(false);
			expect(
				MarkChangelogSeenSchema.body.safeParse({ version: `1.0.0-${'a'.repeat(130)}` }).success,
			).toBe(false);
			expect(MarkChangelogSeenSchema.body.safeParse({}).success).toBe(false);
		});

		it('safely falls back on invalid query params for GetChangelogPageSchema', () => {
			const fallback = GetChangelogPageSchema.urlSearchParams.parse({
				page: '0',
				category: 'unknown',
				audience: 'superuser',
			});
			expect(fallback).toEqual({
				page: 1,
				category: undefined,
				audience: undefined,
			});
		});
	});

	describe('handleGetChangelogPage', () => {
		it('ignores disallowed audience filter for guests and clamps out-of-range page numbers', async () => {
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _type, _schema, callback) => {
					return await callback({
						urlSearchParams: { page: 99, audience: 'admin', category: undefined },
					});
				},
			);

			const event = { locals: { user: NULLABLE_USER } } as never;
			const result = (await handleGetChangelogPage(
				event,
				'page-server-load',
			)) as unknown as TMockApiResult<TChangelogPageData>;

			expect(result.data.currentVersion).toBe('1.1.0');
			expect(result.data.selectedAudience).toBeNull();
			expect(result.data.allowedAudiences).toEqual(['all']);
			expect(result.data.page).toBe(1);
			expect(result.data.releases).toHaveLength(2);
			expect(
				result.data.releases.every((release) => release.entries.every((e) => e.audience === 'all')),
			).toBe(true);
		});

		it('allows OWNER users to filter by admin audience and returns allowedAudiences', async () => {
			mockUserActions.findUserById.mockResolvedValue({
				id: 'owner-1',
				role: 'OWNER',
			});
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _type, _schema, callback) => {
					return await callback({
						urlSearchParams: { page: 1, audience: 'admin', category: 'feature' },
					});
				},
			);

			const event = {
				locals: { user: { ...NULLABLE_USER, id: 'owner-1', role: 'OWNER' } },
			} as never;
			const result = (await handleGetChangelogPage(
				event,
				'page-server-load',
			)) as unknown as TMockApiResult<TChangelogPageData>;

			expect(result.data.selectedAudience).toBe('admin');
			expect(result.data.selectedCategory).toBe('feature');
			expect(result.data.allowedAudiences).toEqual(['all', 'moderator', 'admin']);
			expect(result.data.releases).toHaveLength(1);
			expect(
				result.data.releases[0]?.entries.every(
					(e) => e.audience === 'admin' && e.category === 'feature',
				),
			).toBe(true);
		});

		it('returns a 500 error response if the changelog document has no releases', async () => {
			vi.spyOn(changelogLoad, 'loadChangelogDocument').mockReturnValueOnce({
				repositoryUrl: 'https://github.com/Dexbooru/dexbooru-web',
				releases: [],
			});
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _type, _schema, callback) => {
					return await callback({
						urlSearchParams: { page: 1, audience: undefined, category: undefined },
					});
				},
			);

			const event = { locals: { user: NULLABLE_USER } } as never;
			const result = (await handleGetChangelogPage(
				event,
				'page-server-load',
			)) as unknown as TMockApiResult;

			expect(result.status).toBe(500);
			expect(result.message).toContain('no releases');
		});
	});

	describe('handleGetChangelog', () => {
		it('returns only audience="all" entries for unauthenticated guests', async () => {
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _type, _schema, callback) => {
					return await callback({
						urlSearchParams: { page: 1, limit: 10 },
					});
				},
			);

			const event = { locals: { user: NULLABLE_USER } } as never;
			const result = (await handleGetChangelog(
				event,
			)) as TMockApiResult<TChangelogPaginatedResponse>;

			expect(result.status).toBe(200);
			expect(result.data.currentVersion).toBe('1.1.0');
			expect(result.data.releases).toHaveLength(2);

			for (const release of result.data.releases) {
				for (const entry of release.entries) {
					expect(entry.audience).toBe('all');
				}
			}
		});

		it('includes admin entries for OWNER users when filtering by audience=admin', async () => {
			mockUserActions.findUserById.mockResolvedValue({
				id: 'owner-1',
				role: 'OWNER',
			});
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _type, _schema, callback) => {
					return await callback({
						urlSearchParams: { page: 1, limit: 10, audience: 'admin' },
					});
				},
			);

			const event = {
				locals: { user: { ...NULLABLE_USER, id: 'owner-1', role: 'OWNER' } },
			} as never;
			const result = (await handleGetChangelog(
				event,
			)) as TMockApiResult<TChangelogPaginatedResponse>;

			expect(result.status).toBe(200);
			expect(result.data.releases).toHaveLength(1);
			expect(result.data.releases[0]?.entries.every((entry) => entry.audience === 'admin')).toBe(
				true,
			);
		});

		it('filters entries by category', async () => {
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _type, _schema, callback) => {
					return await callback({
						urlSearchParams: { page: 1, limit: 10, category: 'security' },
					});
				},
			);

			const event = { locals: { user: NULLABLE_USER } } as never;
			const result = (await handleGetChangelog(
				event,
			)) as TMockApiResult<TChangelogPaginatedResponse>;

			expect(result.status).toBe(200);
			expect(result.data.releases).toHaveLength(1);
			expect(result.data.releases[0]?.entries.every((entry) => entry.category === 'security')).toBe(
				true,
			);
		});

		it('returns a 500 error response if the changelog document has no releases', async () => {
			vi.spyOn(changelogLoad, 'loadChangelogDocument').mockReturnValueOnce({
				repositoryUrl: 'https://github.com/Dexbooru/dexbooru-web',
				releases: [],
			});
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _type, _schema, callback) => {
					return await callback({
						urlSearchParams: { page: 1, limit: 10 },
					});
				},
			);

			const event = { locals: { user: NULLABLE_USER } } as never;
			const result = (await handleGetChangelog(event)) as TMockApiResult;

			expect(result.status).toBe(500);
			expect(result.message).toContain('no releases');
		});
	});

	describe('handleMarkChangelogSeen', () => {
		it('enforces protected route flag on validateAndHandleRequest', async () => {
			mockControllerHelpers.validateAndHandleRequest.mockResolvedValue({
				status: 401,
				message: 'Unauthorized',
				data: null,
			});

			const event = { locals: { user: NULLABLE_USER } } as never;
			const result = (await handleMarkChangelogSeen(event)) as TMockApiResult;

			expect(result.status).toBe(401);
			expect(mockControllerHelpers.validateAndHandleRequest).toHaveBeenCalledWith(
				event,
				'api-route',
				MarkChangelogSeenSchema,
				expect.any(Function),
				true,
			);
		});

		it('returns 400 for an unknown changelog version', async () => {
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _type, _schema, callback) => {
					return await callback({ body: { version: '9.9.9' } });
				},
			);

			const event = { locals: { user: { ...NULLABLE_USER, id: 'u1' } } } as never;
			const result = (await handleMarkChangelogSeen(event)) as TMockApiResult;

			expect(result.status).toBe(400);
			expect(result.message).toContain('Unknown changelog version');
			expect(mockPreferenceActions.advanceLastSeenChangelogVersion).not.toHaveBeenCalled();
		});

		it('returns 429 when rate limit is exceeded', async () => {
			mockRedis.incr.mockResolvedValue(31);
			mockRedis.pTTL.mockResolvedValue(30_000);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _type, _schema, callback) => {
					return await callback({ body: { version: '1.1.0' } });
				},
			);

			const event = { locals: { user: { ...NULLABLE_USER, id: 'u1' } } } as never;
			const result = (await handleMarkChangelogSeen(event)) as Response;

			expect(result.status).toBe(429);
		});

		it('atomically advances lastSeenChangelogVersion when moving forward', async () => {
			mockPreferenceActions.advanceLastSeenChangelogVersion.mockResolvedValue({
				lastSeenChangelogVersion: '1.1.0',
				updated: true,
			});
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _type, _schema, callback) => {
					return await callback({ body: { version: '1.1.0' } });
				},
			);

			const event = { locals: { user: { ...NULLABLE_USER, id: 'u1' } } } as never;
			const result = (await handleMarkChangelogSeen(event)) as TMockApiResult<{
				lastSeenChangelogVersion: string;
			}>;

			expect(result.status).toBe(200);
			expect(result.message).toBe('Changelog version marked as seen.');
			expect(result.data.lastSeenChangelogVersion).toBe('1.1.0');
			expect(mockPreferenceActions.advanceLastSeenChangelogVersion).toHaveBeenCalledWith(
				'u1',
				'1.1.0',
			);
		});

		it('returns the surviving watermark without regressing when an older version is submitted', async () => {
			mockPreferenceActions.advanceLastSeenChangelogVersion.mockResolvedValue({
				lastSeenChangelogVersion: '1.1.0',
				updated: false,
			});
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _type, _schema, callback) => {
					return await callback({ body: { version: '1.0.0' } });
				},
			);

			const event = { locals: { user: { ...NULLABLE_USER, id: 'u1' } } } as never;
			const result = (await handleMarkChangelogSeen(event)) as TMockApiResult<{
				lastSeenChangelogVersion: string;
			}>;

			expect(result.status).toBe(200);
			expect(result.message).toBe('Changelog version already acknowledged.');
			expect(result.data.lastSeenChangelogVersion).toBe('1.1.0');
			expect(mockPreferenceActions.advanceLastSeenChangelogVersion).toHaveBeenCalledWith(
				'u1',
				'1.0.0',
			);
		});
	});
});
