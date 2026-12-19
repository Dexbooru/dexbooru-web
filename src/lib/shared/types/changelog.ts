export const CHANGELOG_CATEGORIES = ['feature', 'fix', 'patch', 'security', 'breaking'] as const;

export type TChangelogCategory = (typeof CHANGELOG_CATEGORIES)[number];

export const CHANGELOG_AUDIENCES = ['all', 'moderator', 'admin'] as const;

export type TChangelogAudience = (typeof CHANGELOG_AUDIENCES)[number];

export type TChangelogEntry = {
	category: TChangelogCategory;
	audience: TChangelogAudience;
	description: string;
	commit: string;
	pr?: number;
};

export type TChangelogRelease = {
	version: string;
	date: string;
	title?: string;
	summary?: string;
	entries: TChangelogEntry[];
};

export type TChangelogDocument = {
	repositoryUrl: string;
	releases: TChangelogRelease[];
};

export type TLayoutChangelogData = {
	repositoryUrl: string;
	currentVersion: string;
	latestRelease: TChangelogRelease | null;
	unseenReleases: TChangelogRelease[];
	totalUnseenCount: number;
	hasUnread: boolean;
};

export type TChangelogPaginatedResponse = {
	repositoryUrl: string;
	currentVersion: string;
	releases: TChangelogRelease[];
	page: number;
	limit: number;
	totalReleases: number;
	totalPages: number;
};

export type TChangelogPageData = TChangelogPaginatedResponse & {
	selectedCategory: TChangelogCategory | null;
	selectedAudience: TChangelogAudience | null;
	allowedAudiences: TChangelogAudience[];
};
