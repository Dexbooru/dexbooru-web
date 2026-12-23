import { describe, expect, it } from 'vitest';
import {
	assignTagAndArtistEntities,
	hydratePostsTagAndArtistEntities,
} from '#lib/server/helpers/postHydration.ts';

describe('postHydration', () => {
	it('splits and trims tag/artist strings into entity arrays', () => {
		const post = {
			tagString: ' tag-a , tag-b , ',
			artistString: ' artist-a,artist-b ',
		};

		const hydratedPost = assignTagAndArtistEntities(post);

		expect(hydratedPost.tags).toEqual([{ name: 'tag-a' }, { name: 'tag-b' }]);
		expect(hydratedPost.artists).toEqual([{ name: 'artist-a' }, { name: 'artist-b' }]);
		expect(post).toEqual({
			tagString: ' tag-a , tag-b , ',
			artistString: ' artist-a,artist-b ',
		});
	});

	it('hydrates a list of posts without mutating the originals', () => {
		const posts = [
			{ tagString: 'a', artistString: 'b' },
			{ tagString: 'c', artistString: 'd' },
		];

		const hydratedPosts = hydratePostsTagAndArtistEntities(posts);

		expect(hydratedPosts[0]?.tags).toEqual([{ name: 'a' }]);
		expect(hydratedPosts[1]?.artists).toEqual([{ name: 'd' }]);
		expect(posts[0]).toEqual({ tagString: 'a', artistString: 'b' });
	});
});
