import { getLatestReleaseVersion, loadChangelogDocument } from '$lib/server/changelog/load';
import { PUBLIC_USER_SELECTORS } from '$lib/server/constants/users';
import { getUserNotificationsFromId } from '$lib/server/db/actions/notification';
import { findUserPreferences } from '$lib/server/db/actions/preference';
import { findUserById } from '$lib/server/db/actions/user';
import { getApplicationConfiguration } from '$lib/server/applicationConfiguration';
import { NULLABLE_USER, NULLABLE_USER_USER_PREFERENCES } from '$lib/shared/constants/auth';
import {
	filterChangelogReleasesByRole,
	getUnseenChangelogReleases,
} from '$lib/shared/helpers/changelog';
import type { TLayoutChangelogData } from '$lib/shared/types/changelog';
import { clearSessionIdCookie } from '$lib/server/helpers/cookies';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
	const locals = event.locals;

	const user =
		locals.user.id === NULLABLE_USER.id
			? NULLABLE_USER
			: ((await findUserById(locals.user.id, PUBLIC_USER_SELECTORS)) ?? NULLABLE_USER);

	if (user.id === NULLABLE_USER.id) {
		clearSessionIdCookie(event.cookies);
	}

	const userPreferences =
		locals.user.id === NULLABLE_USER.id
			? NULLABLE_USER_USER_PREFERENCES
			: await findUserPreferences(locals.user.id);
	const userNotifications =
		locals.user.id === NULLABLE_USER.id ? null : await getUserNotificationsFromId(locals.user.id);
	const applicationConfiguration = await getApplicationConfiguration();

	const changelogDocument = loadChangelogDocument();
	const isAuthenticated = user.id !== NULLABLE_USER.id;
	const visibleReleases = filterChangelogReleasesByRole(
		changelogDocument.releases,
		isAuthenticated ? user.role : null,
	);
	const latestRelease = visibleReleases[0] ?? null;
	const unseenSummary = isAuthenticated
		? getUnseenChangelogReleases(visibleReleases, userPreferences.lastSeenChangelogVersion)
		: {
				unseenReleases: latestRelease ? [latestRelease] : [],
				totalUnseenCount: 0,
				hasUnread: false,
			};

	const changelog: TLayoutChangelogData = {
		repositoryUrl: changelogDocument.repositoryUrl,
		currentVersion: getLatestReleaseVersion(changelogDocument),
		latestRelease,
		unseenReleases: unseenSummary.unseenReleases,
		totalUnseenCount: unseenSummary.totalUnseenCount,
		hasUnread: unseenSummary.hasUnread,
	};

	return {
		user,
		userPreferences,
		userNotifications,
		applicationConfiguration,
		changelog,
	};
};
