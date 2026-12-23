import type { Prisma } from '#generated/prisma/client.ts';

export const ANALYTICS_LABEL_SELECTORS = {
	name: true,
	postCount: true,
} as const satisfies Prisma.TagSelect;

export const ANALYTICS_ARTIST_SELECTORS = {
	name: true,
	postCount: true,
} as const satisfies Prisma.ArtistSelect;

export type AnalyticsTagPayload = Prisma.TagGetPayload<{
	select: typeof ANALYTICS_LABEL_SELECTORS;
}>;
export type AnalyticsArtistPayload = Prisma.ArtistGetPayload<{
	select: typeof ANALYTICS_ARTIST_SELECTORS;
}>;
