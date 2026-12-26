import type { ApplicationConfiguration } from '#generated/prisma/browser.ts';

export type TApplicationConfiguration = ApplicationConfiguration;

export type TCoreApplicationConfiguration = Omit<
	TApplicationConfiguration,
	'id' | 'createdAt' | 'updatedAt'
>;

export type TNumericApplicationConfigurationKey = {
	[K in keyof TCoreApplicationConfiguration]: TCoreApplicationConfiguration[K] extends number
		? K
		: never;
}[keyof TCoreApplicationConfiguration];

export type TApplicationConfigurationSection = {
	labels: Pick<
		TCoreApplicationConfiguration,
		| 'maximumTagLength'
		| 'maximumArtistLength'
		| 'maximumTagDescriptionLength'
		| 'maximumArtistDescriptionLength'
		| 'maximumArtistSocialMediaLength'
		| 'maximumArtistSocialMediasLength'
		| 'maximumLabelsPerPage'
		| 'maximumBlacklistedTags'
		| 'maximumBlacklistedArtists'
	>;
	posts: Pick<
		TCoreApplicationConfiguration,
		| 'maximumSourceLinkLength'
		| 'maximumPostsPerPage'
		| 'maximumSimilarPostsPerPost'
		| 'maximumTagsPerPost'
		| 'maximumArtistsPerPost'
		| 'maximumPostDescriptionLength'
		| 'maximumCommentsPerPost'
		| 'maximumDuplicatesToSearchOnPostUpload'
	>;
	images: Pick<
		TCoreApplicationConfiguration,
		| 'maximumImagesPerPost'
		| 'maximumPostImageUploadSizeMb'
		| 'maximumProfilePictureImageUploadSizeMb'
		| 'maximumCollectionThumbnailSizeMb'
		| 'imageCompressionQuality'
	>;
	videos: Pick<
		TCoreApplicationConfiguration,
		| 'allowVideoUploads'
		| 'maximumVideoUploadSizeMb'
		| 'maximumVideoDurationSeconds'
		| 'videoCompressionQuality'
	>;
	comments: Pick<
		TCoreApplicationConfiguration,
		'maximumCommentContentLength' | 'maximumCommentsPerPage'
	>;
	collections: Pick<
		TCoreApplicationConfiguration,
		| 'maximumCollectionTitleLength'
		| 'maximumCollectionDescriptionLength'
		| 'maximumPostsPerCollection'
		| 'maximumCollectionsPerPage'
	>;
	auth: Pick<
		TCoreApplicationConfiguration,
		| 'minimumUsernameLength'
		| 'maximumUsernameLength'
		| 'minimumPasswordLength'
		| 'maximumPasswordLength'
	>;
	preferences: Pick<TCoreApplicationConfiguration, 'maximumSiteWideCssLength'>;
	reports: Pick<
		TCoreApplicationConfiguration,
		'maximumReportReasonDescriptionLength' | 'maximumReportsPerPage'
	>;
	pagination: Pick<TCoreApplicationConfiguration, 'maximumTagsPerPage' | 'maximumArtistsPerPage'>;
	rateLimit: Pick<
		TCoreApplicationConfiguration,
		'likePostRateLimitMax' | 'likePostRateLimitWindowMs'
	>;
	sauceNao: Pick<TCoreApplicationConfiguration, 'sauceNaoMinimumSimilarity'>;
	changelog: Pick<
		TCoreApplicationConfiguration,
		'autoOpenChangelogModalForUsers' | 'autoOpenChangelogModalForGuests'
	>;
};

export type TApplicationConfigurationSectionKey = keyof TApplicationConfigurationSection;
export type TApplicationConfigurationKey = keyof TCoreApplicationConfiguration;

export type TApplicationConfigurationYaml = {
	[K in keyof TApplicationConfigurationSection]?: Partial<TApplicationConfigurationSection[K]>;
};

export type TPartialApplicationConfiguration = Partial<TCoreApplicationConfiguration>;
