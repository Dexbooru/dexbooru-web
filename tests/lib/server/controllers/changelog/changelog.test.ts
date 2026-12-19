import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	handleGetChangelog,
	handleGetChangelogPage,
	handleMarkChangelogSeen,
} from '$lib/server/controllers/changelog';
import {
	GetChangelogPageSchema,
	GetChangelogSchema,
	MarkChangelogSeenSchema,
} from '$lib/server/controllers/request-schemas/changelog';
import { clearChangelogCache } from '$lib/server/changelog/load';
import { NULLABLE_USER, NULLABLE_USER_USER_PREFERENCES } from '$lib/shared/constants/auth';
import type { TChangelogPageData, TChangelogPaginatedResponse } from '$lib/shared/types/changelog';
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

describe('changelog request schemas & controllers', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		clearChangelogCache();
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
			expect(MarkChangelogSeenSchema.body.safeParse({ version: '1.0.0' }).success).toBe(true);
			expect(MarkChangelogSeenSchema.body.safeParse({ version: 'v1.0.0' }).success).toBe(false);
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
			)) as TMockApiResult<TChangelogPageData>;

			expect(result.data.selectedAudience).toBeNull();
			expect(result.data.allowedAudiences).toEqual(['all']);
			expect(result.data.page).toBe(1);
			expect(result.data.releases[0]?.entries.every((e) => e.audience === 'all')).toBe(true);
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
			)) as TMockApiResult<TChangelogPageData>;

			expect(result.data.selectedAudience).toBe('admin');
			expect(result.data.selectedCategory).toBe('feature');
			expect(result.data.allowedAudiences).toEqual(['all', 'moderator', 'admin']);
			expect(
				result.data.releases[0]?.entries.every(
					(e) => e.audience === 'admin' && e.category === 'feature',
				),
			).toBe(true);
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
			expect(result.data.currentVersion).toBe('1.0.0');
			expect(result.data.releases.length).toBeGreaterThan(0);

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
			expect(result.data.releases.length).toBeGreaterThan(0);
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
			expect(result.data.releases[0]?.entries.every((entry) => entry.category === 'security')).toBe(
				true,
			);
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
			expect(mockPreferenceActions.updateUserPreferences).not.toHaveBeenCalled();
		});

		it('returns 429 when rate limit is exceeded', async () => {
			mockRedis.incr.mockResolvedValue(31);
			mockRedis.pTTL.mockResolvedValue(30_000);
			mockControllerHelpers.validateAndHandleRequest.mockImplementation(
				async (_event, _type, _schema, callback) => {
					return await callback({ body: { version: '1.0.0' } });
				},
			);

			const event = { locals: { user: { ...NULLABLE_USER, id: 'u1' } } } as never;
			const result = (await handleMarkChangelogSeen(event)) as Response;

			expect(result.status).toBe(429);
		});

		it('persists lastSeenChangelogVersion when moving forward', async () => {
			mockPreferenceActions.findUserPreferences.mockResolvedValue({
				...NULLABLE_USER_USER_PREFERENCES,
				userId: 'u1',
				lastSeenChangelogVersion: null,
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
			expect(result.data.lastSeenChangelogVersion).toBe('1.0.0');
			expect(mockPreferenceActions.updateUserPreferences).toHaveBeenCalledWith('u1', {
				lastSeenChangelogVersion: '1.0.0',
			});
		});

		it('does not regress lastSeenChangelogVersion when an older or equal version is submitted', async () => {
			mockPreferenceActions.findUserPreferences.mockResolvedValue({
				...NULLABLE_USER_USER_PREFERENCES,
				userId: 'u1',
				lastSeenChangelogVersion: '2.0.0',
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
			expect(result.data.lastSeenChangelogVersion).toBe('2.0.0');
			expect(mockPreferenceActions.updateUserPreferences).not.toHaveBeenCalled();
		});
	});
});
