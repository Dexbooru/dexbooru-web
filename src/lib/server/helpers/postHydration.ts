export type THydratablePost = {
	tagString: string;
	artistString: string;
};

export type THydratedPostLabels = {
	tags: { name: string }[];
	artists: { name: string }[];
};

const splitLabelString = (value: string) =>
	value
		.split(',')
		.map((label) => label.trim())
		.filter((label) => label.length > 0)
		.map((name) => ({ name }));

export const assignTagAndArtistEntities = <T extends THydratablePost>(
	post: T,
): T & THydratedPostLabels => {
	return {
		...post,
		tags: splitLabelString(post.tagString),
		artists: splitLabelString(post.artistString),
	};
};

export const hydratePostsTagAndArtistEntities = <T extends THydratablePost>(
	posts: T[],
): Array<T & THydratedPostLabels> => {
	return posts.map(assignTagAndArtistEntities);
};
