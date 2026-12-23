import type { UserPreference } from '#generated/prisma/browser.ts';
import type { TApplicationConfiguration } from '#lib/shared/applicationConfiguration/index.ts';
import { NULLABLE_USER, NULLABLE_USER_USER_PREFERENCES } from '#lib/shared/constants/auth.ts';
import CommentTree from '#lib/shared/helpers/comments.ts';
import type {
	TCollectionHiddenPageData,
	TCollectionListItem,
	TCollectionPaginationData,
} from '#lib/shared/types/collections.ts';
import type { TCommentPaginationData, TGeneralComment } from '#lib/shared/types/comments.ts';
import type { TFriendData } from '#lib/shared/types/friends.ts';
import type { TModerationPaginationData } from '#lib/shared/types/moderation.ts';
import type { TUserNotifications } from '#lib/shared/types/notifcations.ts';
import type { TLayoutChangelogData } from '#lib/shared/types/changelog.ts';
import type {
	THiddenPagePostData,
	TPageLoadPost,
	TPost,
	TPostPaginationData,
} from '#lib/shared/types/posts.ts';
import type { TUser } from '#lib/shared/types/users.ts';
import { getContext, setContext } from 'svelte';
import { writable, type Writable } from 'svelte/store';
import type { LayoutData } from '../../../routes/$types';
import {
	APPLICATION_CONFIGURATION_CONTEXT_KEY,
	ACTIVE_MODAL_CONTEXT_KEY,
	BLACKLISTED_POST_PAGE_CONTEXT_KEY,
	CHANGELOG_CONTEXT_KEY,
	CHANGE_PASSWORD_AUTH_REQUIREMENTS_CONTEXT_KEY,
	CHANGE_USERNAME_AUTH_REQUIREMENTS_CONTEXT_KEY,
	COLLECTIONS_PAGE_CONTEXT_KEY,
	COLLECTION_PAGINATION_DATA_CONTEXT_KEY,
	COMMENTS_PAGE_CONTEXT_KEY,
	COMMENT_PAGINATION_DATA_CONTEXT_KEY,
	COMMENT_TREE_CONTEXT_KEY,
	FOOTER_CONTEXT_KEY,
	FRIEND_DATA_CONTEXT_KEY,
	HIDDEN_COLLECTIONS_PAGE_CONTEXT_KEY,
	HIDDEN_POSTS_PAGE_CONTEXT_KEY,
	MODERATION_PAGINATION_DATA_CONTEXT_KEY,
	NSFW_COLLECTIONS_PAGE_CONTEXT_KEY,
	NSFW_POST_PAGE_CONTEXT_KEY,
	ORIGINAL_COLLECTIONS_PAGE_CONTEXT_KEY,
	ORIGINAL_POSTS_PAGE_CONTEXT_KEY,
	POSTS_PAGE_CONTEXT_KEY,
	POST_PAGINATION_DATA_CONTEXT_KEY,
	QUERY_CONTEXT_KEY,
	REGISTER_FORM_AUTH_REQUIREMENTS_CONTEXT_KEY,
	UPDATED_POST_CONTEXT_KEY,
	USER_COLLECTIONS_CONTEXT_KEY,
	USER_CONTEXT_KEY,
	USER_NOTIFICATIONS_CONTEXT_KEY,
	USER_PREFERENCE_CONTEXT_KEY,
} from '../constants/context';
import type { TAuthFormRequirementData, TFooterStoreData, TModalStoreData } from '../types/stores';

export const initLayoutContexts = (data: LayoutData) => {
	updateAuthenticatedUserNotifications(
		data.user.id === NULLABLE_USER.id ? null : data.userNotifications,
	);
	updateAuthenticatedUser(data.user.id === NULLABLE_USER.id ? null : data.user);
	updateAuthenticatedUserPreferences(
		data.user.id === NULLABLE_USER.id ? NULLABLE_USER_USER_PREFERENCES : data.userPreferences,
	);
	updateApplicationConfiguration(data.applicationConfiguration);
	updateChangelog(data.changelog);
	updatePostPagination(null);
	updatePostsPage([]);
	updateOriginalPostsPage([]);
	updateBlacklistedPostPage([]);
	updateNsfwPostPage([]);
	updateHiddenPostsPage({
		nsfwPosts: [],
		blacklistedPosts: [],
	});
	updateCommentTree(new CommentTree());
	updateActiveModal({
		isOpen: false,
		focusedModalName: null,
	});
	updateFooter({
		height: 0,
		bottom: 0,
		element: null,
	});
	updateChangePasswordAuthRequirements({});
	updateRegisterFormAuthRequirements({});
	updateChangeUsernameAuthRequirements({});
	updateCollectionPage([]);
	updateOriginalCollectionPage([]);
	updateNsfwCollectionsPage([]);
	updateCollectionPagination(null);
	updateHiddenCollectionsPage({
		nsfwCollections: [],
	});
	updateUserCollections([]);
	updateGlobalQuery('');
	updateCommentsPage([]);
	updateCommentPaginationData(null);
	updateFriendsData(null);
	updateUpdatedPost({});
	updateModerationPaginationData(null);
};

export const updateModerationPaginationData = (data: TModerationPaginationData | null) => {
	const updatedData = writable(data);
	setContext(MODERATION_PAGINATION_DATA_CONTEXT_KEY, updatedData);
};

export const updateUpdatedPost = (updatedPost: Partial<TPost>) => {
	const updatedPostStore = writable(updatedPost);
	setContext(UPDATED_POST_CONTEXT_KEY, updatedPostStore);
};

export const updateFriendsData = (friendsData: TFriendData | null) => {
	const updatedFriendsData = writable(friendsData);
	setContext(FRIEND_DATA_CONTEXT_KEY, updatedFriendsData);
};

export const updateCommentsPage = (comments: TGeneralComment[]) => {
	const updatedComments = writable(comments);
	setContext(COMMENTS_PAGE_CONTEXT_KEY, updatedComments);
};

export const updateCommentPaginationData = (data: TCommentPaginationData | null) => {
	const updatedData = writable(data);
	setContext(COMMENT_PAGINATION_DATA_CONTEXT_KEY, updatedData);
};

export const updateGlobalQuery = (query: string) => {
	const updatedQuery = writable(query);
	setContext(QUERY_CONTEXT_KEY, updatedQuery);
};

export const updateUserCollections = (collections: TCollectionListItem[]) => {
	const updatedCollections = writable(collections);
	setContext(USER_COLLECTIONS_CONTEXT_KEY, updatedCollections);
};

export const updateHiddenCollectionsPage = (collectionData: TCollectionHiddenPageData) => {
	const updatedCollections = writable(collectionData);
	setContext(HIDDEN_COLLECTIONS_PAGE_CONTEXT_KEY, updatedCollections);
};

export const updateNsfwCollectionsPage = (collections: TCollectionListItem[]) => {
	const updatedCollections = writable(collections);
	setContext(NSFW_COLLECTIONS_PAGE_CONTEXT_KEY, updatedCollections);
};

export const updateCollectionPagination = (paginationData: TCollectionPaginationData | null) => {
	const updatedCollectionData = writable(paginationData);
	setContext(COLLECTION_PAGINATION_DATA_CONTEXT_KEY, updatedCollectionData);
};

export const updateOriginalCollectionPage = (collections: TCollectionListItem[]) => {
	const updatedCollections = writable(collections);
	setContext(ORIGINAL_COLLECTIONS_PAGE_CONTEXT_KEY, updatedCollections);
};

export const updateCollectionPage = (collections: TCollectionListItem[]) => {
	const updatedCollections = writable(collections);
	setContext(COLLECTIONS_PAGE_CONTEXT_KEY, updatedCollections);
};

export const updateChangePasswordAuthRequirements = (requirements: TAuthFormRequirementData) => {
	const updatedRequirements = writable(requirements);
	setContext(CHANGE_PASSWORD_AUTH_REQUIREMENTS_CONTEXT_KEY, updatedRequirements);
};

export const updateChangeUsernameAuthRequirements = (requirements: TAuthFormRequirementData) => {
	const updatedRequirements = writable(requirements);
	setContext(CHANGE_USERNAME_AUTH_REQUIREMENTS_CONTEXT_KEY, updatedRequirements);
};

export const updateRegisterFormAuthRequirements = (requirements: TAuthFormRequirementData) => {
	const updatedRequirements = writable(requirements);
	setContext(REGISTER_FORM_AUTH_REQUIREMENTS_CONTEXT_KEY, updatedRequirements);
};

export const updateFooter = (footerData: TFooterStoreData) => {
	const updatedFooter = writable(footerData);
	setContext(FOOTER_CONTEXT_KEY, updatedFooter);
};

export const updateCommentTree = (commentTree: CommentTree) => {
	const updatedCommentTree = writable(commentTree);
	setContext(COMMENT_TREE_CONTEXT_KEY, updatedCommentTree);
};

export const updateActiveModal = (activeModal: TModalStoreData) => {
	const updatedActiveModal = writable(activeModal);
	setContext(ACTIVE_MODAL_CONTEXT_KEY, updatedActiveModal);
};

export const updatePostPagination = (paginationData: TPostPaginationData | null) => {
	const updatedPaginationData = writable(paginationData);
	setContext(POST_PAGINATION_DATA_CONTEXT_KEY, updatedPaginationData);
};

export const updatePostsPage = (posts: TPageLoadPost[]) => {
	const updatedPosts = writable(posts);
	setContext(POSTS_PAGE_CONTEXT_KEY, updatedPosts);
};

export const updateOriginalPostsPage = (originalPosts: TPageLoadPost[]) => {
	const updatedOriginalPosts = writable(originalPosts);
	setContext(ORIGINAL_POSTS_PAGE_CONTEXT_KEY, updatedOriginalPosts);
};

export const updateBlacklistedPostPage = (blacklistedPosts: TPageLoadPost[]) => {
	const updatedBlacklistedPosts = writable(blacklistedPosts);
	setContext(BLACKLISTED_POST_PAGE_CONTEXT_KEY, updatedBlacklistedPosts);
};

export const updateNsfwPostPage = (nsfwPosts: TPageLoadPost[]) => {
	const updatedNsfwPosts = writable(nsfwPosts);
	setContext(NSFW_POST_PAGE_CONTEXT_KEY, updatedNsfwPosts);
};

export const updateHiddenPostsPage = (hiddenPagePosts: THiddenPagePostData) => {
	const updatedHiddenPosts = writable(hiddenPagePosts);
	setContext(HIDDEN_POSTS_PAGE_CONTEXT_KEY, updatedHiddenPosts);
};

export const updateAuthenticatedUser = (user: TUser | null) => {
	const updatedUser = writable(user);
	setContext(USER_CONTEXT_KEY, updatedUser);
};

export const updateAuthenticatedUserNotifications = (notifications: TUserNotifications | null) => {
	const updatedNotifications = writable(notifications);
	setContext(USER_NOTIFICATIONS_CONTEXT_KEY, updatedNotifications);
};

export const updateAuthenticatedUserPreferences = (userPreferences: UserPreference) => {
	const updatedUserPreferences = writable(userPreferences);
	setContext(USER_PREFERENCE_CONTEXT_KEY, updatedUserPreferences);
};

export const updateApplicationConfiguration = (
	applicationConfiguration: TApplicationConfiguration,
) => {
	const updatedConfiguration = writable(applicationConfiguration);
	setContext(APPLICATION_CONFIGURATION_CONTEXT_KEY, updatedConfiguration);
};

export const updateChangelog = (changelog: TLayoutChangelogData) => {
	const updatedChangelog = writable(changelog);
	setContext(CHANGELOG_CONTEXT_KEY, updatedChangelog);
};

export const getModerationPaginationData = () => {
	return getContext<Writable<TModerationPaginationData | null>>(
		MODERATION_PAGINATION_DATA_CONTEXT_KEY,
	);
};

export const getUpdatedPost = () => {
	return getContext<Writable<Partial<TPost>>>(UPDATED_POST_CONTEXT_KEY);
};

export const getFriendData = () => {
	return getContext<Writable<TFriendData | null>>(FRIEND_DATA_CONTEXT_KEY);
};

export const getCommentsPage = () => {
	return getContext<Writable<TGeneralComment[]>>(COMMENTS_PAGE_CONTEXT_KEY);
};

export const getCommentPaginationData = () => {
	return getContext<Writable<TCommentPaginationData | null>>(COMMENT_PAGINATION_DATA_CONTEXT_KEY);
};

export const getGlobalQuery = () => {
	return getContext<Writable<string>>(QUERY_CONTEXT_KEY);
};

export const getUserCollections = () => {
	return getContext<Writable<TCollectionListItem[]>>(USER_COLLECTIONS_CONTEXT_KEY);
};

export const getHiddenCollectionsPage = () => {
	return getContext<Writable<TCollectionHiddenPageData>>(HIDDEN_COLLECTIONS_PAGE_CONTEXT_KEY);
};

export const getNsfwCollectionPage = () => {
	return getContext<Writable<TCollectionListItem[]>>(NSFW_COLLECTIONS_PAGE_CONTEXT_KEY);
};

export const getOriginalCollectionPage = () => {
	return getContext<Writable<TCollectionListItem[]>>(ORIGINAL_COLLECTIONS_PAGE_CONTEXT_KEY);
};

export const getCollectionPage = () => {
	return getContext<Writable<TCollectionListItem[]>>(COLLECTIONS_PAGE_CONTEXT_KEY);
};

export const getCollectionPaginationData = () => {
	return getContext<Writable<TCollectionPaginationData | null>>(
		COLLECTION_PAGINATION_DATA_CONTEXT_KEY,
	);
};

export const getChangePasswordAuthRequirements = (): Writable<TAuthFormRequirementData> => {
	return getContext<Writable<TAuthFormRequirementData>>(
		CHANGE_PASSWORD_AUTH_REQUIREMENTS_CONTEXT_KEY,
	);
};

export const getChangeUsernameAuthRequirements = (): Writable<TAuthFormRequirementData> => {
	return getContext<Writable<TAuthFormRequirementData>>(
		CHANGE_USERNAME_AUTH_REQUIREMENTS_CONTEXT_KEY,
	);
};

export const getRegisterFormAuthRequirements = (): Writable<TAuthFormRequirementData> => {
	return getContext<Writable<TAuthFormRequirementData>>(
		REGISTER_FORM_AUTH_REQUIREMENTS_CONTEXT_KEY,
	);
};

export const getAuthenticatedUser = () => {
	return getContext<Writable<TUser | null>>(USER_CONTEXT_KEY);
};

export const getAuthenticatedUserPreferences = () => {
	return getContext<Writable<UserPreference>>(USER_PREFERENCE_CONTEXT_KEY);
};

export const getAuthenticatedUserNotifications = () => {
	return getContext<Writable<TUserNotifications | null>>(USER_NOTIFICATIONS_CONTEXT_KEY);
};

export const getApplicationConfiguration = () => {
	return getContext<Writable<TApplicationConfiguration>>(APPLICATION_CONFIGURATION_CONTEXT_KEY);
};

export const setApplicationConfiguration = (configuration: TApplicationConfiguration) => {
	getApplicationConfiguration().set(configuration);
};

export const getPostPaginationData = () => {
	return getContext<Writable<TPostPaginationData | null>>(POST_PAGINATION_DATA_CONTEXT_KEY);
};

export const getPostsPage = () => {
	return getContext<Writable<TPageLoadPost[]>>(POSTS_PAGE_CONTEXT_KEY);
};

export const getOriginalPostsPage = () => {
	return getContext<Writable<TPageLoadPost[]>>(ORIGINAL_POSTS_PAGE_CONTEXT_KEY);
};

export const getBlacklistedPostPage = () => {
	return getContext<Writable<TPageLoadPost[]>>(BLACKLISTED_POST_PAGE_CONTEXT_KEY);
};

export const getNsfwPostPage = () => {
	return getContext<Writable<TPageLoadPost[]>>(NSFW_POST_PAGE_CONTEXT_KEY);
};

export const getHiddenPostsPage = () => {
	return getContext<Writable<THiddenPagePostData>>(HIDDEN_POSTS_PAGE_CONTEXT_KEY);
};

export const getActiveModal = () => {
	return getContext<Writable<TModalStoreData>>(ACTIVE_MODAL_CONTEXT_KEY);
};

export const getCommentTree = () => {
	return getContext<Writable<CommentTree>>(COMMENT_TREE_CONTEXT_KEY);
};

export const getFooter = () => {
	return getContext<Writable<TFooterStoreData>>(FOOTER_CONTEXT_KEY);
};

export const getChangelog = () => {
	return getContext<Writable<TLayoutChangelogData>>(CHANGELOG_CONTEXT_KEY);
};
