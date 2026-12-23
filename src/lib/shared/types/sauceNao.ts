import type { Prisma } from '#generated/prisma/browser.ts';
import type { POST_SOURCE_TYPES } from '../constants/posts';

export type TPostSourceType = (typeof POST_SOURCE_TYPES)[number];

export const SAUCE_NAO_INDEX_SELECT = {
	id: true,
	maskBit: true,
	name: true,
	available: true,
	enabled: true,
	sourceType: true,
} as const satisfies Prisma.SauceNaoIndexSelect;

export type TSauceNaoIndex = Prisma.SauceNaoIndexGetPayload<{
	select: typeof SAUCE_NAO_INDEX_SELECT;
}>;

export type TPostSourceFields = {
	characterName: string;
	sourceTitle: string;
	sourceType: TPostSourceType;
};

export type TPostSourceOverrides = {
	characterName?: string;
	sourceTitle?: string;
	sourceType?: TPostSourceType;
};

export type TPostSourceResolution =
	({ status: 'known' } & TPostSourceFields) | { status: 'unknown' };

export type TSauceNaoMatch = {
	indexId: number;
	indexName: string;
	sourceType: TPostSourceType | null;
	similarity: number;
	thumbnailUrl: string;
	title: string | null;
	sourceUrls: string[];
	artists: string[];
	characters: string[];
	series: string[];
};

export type TSauceNaoImageSuggestions = {
	matches: TSauceNaoMatch[];
	artists: string[];
	characters: string[];
	series: string[];
	sourceUrls: string[];
};

export type TSauceNaoSuggestionsResponse =
	| { status: 'disabled' }
	| { status: 'rate_limited' }
	| { status: 'ok'; suggestions: TSauceNaoImageSuggestions };
