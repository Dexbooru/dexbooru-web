import { handleGetAnimeSearchResults } from '#lib/server/controllers/anime/index.ts';
import type { TJikanAnimeSearchResponse } from '#lib/server/helpers/jikan.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const response = (await handleGetAnimeSearchResults(event, 'page-server-load')) as
		(TJikanAnimeSearchResponse & { transformedTitle: string }) | null;

	return {
		animeData: response,
		title: event.params.title,
	};
};
