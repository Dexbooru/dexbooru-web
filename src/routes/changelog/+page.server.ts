import { loadChangelogDocument } from '$lib/server/changelog/load';
import { DEFAULT_CHANGELOG_PAGE_LIMIT } from '$lib/server/constants/changelog';
import { PUBLIC_USER_SELECTORS } from '$lib/server/constants/users';
import { findUserById } from '$lib/server/db/actions/user';
import { NULLABLE_USER } from '$lib/shared/constants/auth';
import {
	filterChangelogReleasesByRole,
	getAllowedAudiencesForRole,
} from '$lib/shared/helpers/changelog';
import {
	CHANGELOG_AUDIENCES,
	CHANGELOG_CATEGORIES,
	type TChangelogAudience,
	type TChangelogCategory,
} from '$lib/shared/types/changelog';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const document = loadChangelogDocument();
	const user =
		event.locals.user.id === NULLABLE_USER.id
			? null
			: await findUserById(event.locals.user.id, PUBLIC_USER_SELECTORS);

	const rawCategory = event.url.searchParams.get('category');
	const selectedCategory = (CHANGELOG_CATEGORIES as readonly string[]).includes(rawCategory ?? '')
		? (rawCategory as TChangelogCategory)
		: null;

	const allowedAudiences = getAllowedAudiencesForRole(user?.role);
	const rawAudience = event.url.searchParams.get('audience');
	const selectedAudience =
		(CHANGELOG_AUDIENCES as readonly string[]).includes(rawAudience ?? '') &&
		allowedAudiences.includes(rawAudience as TChangelogAudience)
			? (rawAudience as TChangelogAudience)
			: null;

	const rawPage = Number(event.url.searchParams.get('page') ?? '1');
	const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
	const limit = DEFAULT_CHANGELOG_PAGE_LIMIT;

	const filteredReleases = filterChangelogReleasesByRole(document.releases, user?.role, {
		category: selectedCategory ?? undefined,
		audience: selectedAudience ?? undefined,
	});

	const totalReleases = filteredReleases.length;
	const totalPages = Math.max(1, Math.ceil(totalReleases / limit));
	const clampedPage = Math.min(page, totalPages);
	const startIndex = (clampedPage - 1) * limit;
	const releases = filteredReleases.slice(startIndex, startIndex + limit);

	return {
		repositoryUrl: document.repositoryUrl,
		currentVersion: document.releases[0]?.version ?? '0.0.0',
		releases,
		page: clampedPage,
		limit,
		totalReleases,
		totalPages,
		selectedCategory,
		selectedAudience,
		allowedAudiences: [...allowedAudiences],
	};
};
