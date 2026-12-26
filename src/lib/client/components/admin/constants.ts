import type { TSection } from './types';

export const INSTANCE_CONFIGURATION_SECTIONS: TSection[] = [
	{
		name: 'Labels',
		fields: [
			{ key: 'maximumTagLength', label: 'Maximum tag length' },
			{ key: 'maximumArtistLength', label: 'Maximum artist length' },
			{ key: 'maximumTagDescriptionLength', label: 'Maximum tag description length' },
			{ key: 'maximumArtistDescriptionLength', label: 'Maximum artist description length' },
			{ key: 'maximumArtistSocialMediaLength', label: 'Maximum artist social media length' },
			{
				key: 'maximumArtistSocialMediasLength',
				label: 'Maximum artist social medias per artist',
			},
			{ key: 'maximumLabelsPerPage', label: 'Maximum labels per page' },
			{ key: 'maximumBlacklistedTags', label: 'Maximum blacklisted tags' },
			{ key: 'maximumBlacklistedArtists', label: 'Maximum blacklisted artists' },
		],
	},
	{
		name: 'Posts',
		fields: [
			{ key: 'maximumSourceLinkLength', label: 'Maximum source link length' },
			{ key: 'sauceNaoMinimumSimilarity', label: 'SauceNAO minimum match similarity (%)' },
			{ key: 'maximumPostsPerPage', label: 'Maximum posts per page' },
			{ key: 'maximumSimilarPostsPerPost', label: 'Maximum similar posts per post' },
			{ key: 'maximumTagsPerPost', label: 'Maximum tags per post' },
			{ key: 'maximumArtistsPerPost', label: 'Maximum artists per post' },
			{ key: 'maximumPostDescriptionLength', label: 'Maximum post description length' },
			{ key: 'maximumCommentsPerPost', label: 'Maximum comments per post' },
			{
				key: 'maximumDuplicatesToSearchOnPostUpload',
				label: 'Maximum duplicate checks on upload',
			},
		],
	},
	{
		name: 'Images',
		fields: [
			{ key: 'maximumImagesPerPost', label: 'Maximum images per post' },
			{
				key: 'maximumPostImageUploadSizeMb',
				label: 'Maximum post image upload size (MB)',
				step: 0.1,
			},
			{
				key: 'maximumProfilePictureImageUploadSizeMb',
				label: 'Maximum profile picture size (MB)',
				step: 0.1,
			},
			{
				key: 'maximumCollectionThumbnailSizeMb',
				label: 'Maximum collection thumbnail size (MB)',
				step: 0.1,
			},
			{
				key: 'imageCompressionQuality',
				label: 'Image compression quality (1-100)',
				max: 100,
				description:
					'Lower values produce smaller files. 100 stores images losslessly. Applies to new uploads only.',
			},
		],
	},
	{
		name: 'Videos',
		fields: [
			{
				key: 'allowVideoUploads',
				label: 'Allow video uploads',
				inputType: 'boolean',
				description:
					'Requires ffmpeg and ffprobe on the server, which will not start without them while this is on.',
			},
			{
				key: 'maximumVideoUploadSizeMb',
				label: 'Maximum video upload size (MB)',
				step: 0.1,
				description:
					'Applies per file, before compression. The server BODY_SIZE_LIMIT must be large enough for a whole post.',
			},
			{
				key: 'maximumVideoDurationSeconds',
				label: 'Maximum video length (seconds)',
			},
			{
				key: 'videoCompressionQuality',
				label: 'Video compression quality (1-100)',
				max: 100,
				description: 'Lower values produce smaller files. Applies to new uploads only.',
			},
		],
	},
	{
		name: 'Comments',
		fields: [
			{ key: 'maximumCommentContentLength', label: 'Maximum comment content length' },
			{ key: 'maximumCommentsPerPage', label: 'Maximum comments per page' },
		],
	},
	{
		name: 'Collections',
		fields: [
			{ key: 'maximumCollectionTitleLength', label: 'Maximum collection title length' },
			{
				key: 'maximumCollectionDescriptionLength',
				label: 'Maximum collection description length',
			},
			{ key: 'maximumPostsPerCollection', label: 'Maximum posts per collection' },
			{ key: 'maximumCollectionsPerPage', label: 'Maximum collections per page' },
		],
	},
	{
		name: 'Authentication',
		fields: [
			{ key: 'minimumUsernameLength', label: 'Minimum username length' },
			{ key: 'maximumUsernameLength', label: 'Maximum username length' },
			{ key: 'minimumPasswordLength', label: 'Minimum password length' },
			{ key: 'maximumPasswordLength', label: 'Maximum password length' },
		],
	},
	{
		name: 'Preferences, reports and pagination',
		tabLabel: 'Preferences',
		fields: [
			{ key: 'maximumSiteWideCssLength', label: 'Maximum site-wide CSS length' },
			{
				key: 'maximumReportReasonDescriptionLength',
				label: 'Maximum report reason description length',
			},
			{ key: 'maximumReportsPerPage', label: 'Maximum reports per page' },
			{ key: 'maximumTagsPerPage', label: 'Maximum tags per page' },
			{ key: 'maximumArtistsPerPage', label: 'Maximum artists per page' },
		],
	},
	{
		name: 'Rate limit',
		fields: [
			{ key: 'likePostRateLimitMax', label: 'Like post rate limit max' },
			{
				key: 'likePostRateLimitWindowMs',
				label: 'Like post rate limit window (ms)',
			},
		],
	},
	{
		name: 'Changelog',
		fields: [
			{
				key: 'autoOpenChangelogModalForUsers',
				label: "Auto-open What's New modal for signed-in users",
				inputType: 'boolean',
				description:
					'Automatically display unseen release notes in a modal when authenticated users visit after an update.',
			},
			{
				key: 'autoOpenChangelogModalForGuests',
				label: "Auto-open What's New modal for guests",
				inputType: 'boolean',
				description:
					'Automatically display the latest release notes to unauthenticated visitors who have not dismissed this version.',
			},
		],
	},
];
