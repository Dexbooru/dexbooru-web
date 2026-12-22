import { compareSemver, isValidSemver } from '#lib/shared/helpers/semver.ts';

export const LAST_SEEN_CHANGELOG_STORAGE_KEY = 'dexbooru:lastSeenChangelogVersion';

export const getStoredLastSeenChangelogVersion = (): string | null => {
	if (typeof window === 'undefined') return null;
	try {
		const stored = window.localStorage.getItem(LAST_SEEN_CHANGELOG_STORAGE_KEY);
		return stored && isValidSemver(stored) ? stored : null;
	} catch {
		return null;
	}
};

export const setStoredLastSeenChangelogVersion = (version: string): void => {
	if (typeof window === 'undefined' || !isValidSemver(version)) return;
	try {
		const existing = getStoredLastSeenChangelogVersion();
		if (existing && compareSemver(version, existing) <= 0) {
			return;
		}
		window.localStorage.setItem(LAST_SEEN_CHANGELOG_STORAGE_KEY, version);
	} catch {
		// Ignore localStorage quota or private browsing errors.
	}
};
