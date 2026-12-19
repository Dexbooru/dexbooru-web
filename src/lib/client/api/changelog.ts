import type {
	TChangelogAudience,
	TChangelogCategory,
	TChangelogPaginatedResponse,
} from '$lib/shared/types/changelog';
import { getApiAuthHeaders } from '../helpers/auth';

const CHANGELOG_API_URL = '/api/changelog';
const MARK_CHANGELOG_SEEN_API_URL = '/api/users/self/changelog-seen';

type TApiResponse<T> = {
	status: number;
	message: string;
	data: T;
};

export const fetchChangelogReleases = async (params?: {
	page?: number;
	limit?: number;
	category?: TChangelogCategory;
	audience?: TChangelogAudience;
}): Promise<TChangelogPaginatedResponse> => {
	const searchParams = new URLSearchParams();
	if (params?.page) searchParams.set('page', String(params.page));
	if (params?.limit) searchParams.set('limit', String(params.limit));
	if (params?.category) searchParams.set('category', params.category);
	if (params?.audience) searchParams.set('audience', params.audience);

	const query = searchParams.toString();
	const url = query ? `${CHANGELOG_API_URL}?${query}` : CHANGELOG_API_URL;

	const response = await fetch(url, {
		method: 'GET',
		headers: getApiAuthHeaders(),
	});

	const body = (await response.json()) as TApiResponse<TChangelogPaginatedResponse>;
	if (!response.ok || !body?.data) {
		throw new Error(body?.message ?? 'Failed to fetch changelog releases.');
	}
	return body.data;
};

export const markChangelogVersionSeen = async (
	version: string,
): Promise<{ lastSeenChangelogVersion: string }> => {
	const response = await fetch(MARK_CHANGELOG_SEEN_API_URL, {
		method: 'POST',
		headers: {
			...getApiAuthHeaders(),
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({ version }),
	});

	const body = (await response.json()) as TApiResponse<{ lastSeenChangelogVersion: string }>;
	if (!response.ok || !body?.data) {
		throw new Error(body?.message ?? 'Failed to mark changelog version as seen.');
	}
	return body.data;
};
