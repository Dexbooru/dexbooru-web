import type {
	PostCollectionReport,
	PostCollectionReportCategory,
	PostReport,
	PostReportCategory,
	UserReport,
	UserReportCategory,
} from '#generated/prisma/client.ts';
import { UUID_REGEX } from '#lib/shared/constants/search.ts';
import { findCollectionById } from '../../db/actions/collection';
import {
	createPostCollectionReport,
	deletePostCollectionReportByIds,
	findPostCollectionReportsFromCollectionId,
	findPostCollectionsReportsViaPagination,
} from '../../db/actions/collectionReport';
import { findPostById } from '../../db/actions/post';
import {
	createPostReport,
	deletePostReportByIds,
	findPostReportsFromPostId,
	findPostReportsViaPagination,
	updatePostReportStatus,
} from '../../db/actions/postReport';
import { findUserById, findUserByName } from '../../db/actions/user';
import {
	createUserReport,
	deleteUserReportByIds,
	findUserReportsFromUserId,
	findUserReportsViaPagination,
} from '../../db/actions/userReport';
import prisma from '../../db/prisma';
import {
	CreatePostCollectionReportSchema,
	DeletePostCollectionReportSchema,
	GetPostCollectionReportsSchema,
	GetPostCollectionsReportsSchema,
	UpdatePostCollectionReportStatusSchema,
} from '../request-schemas/collectionReports';
import {
	CreatePostReportSchema,
	DeletePostReportSchema,
	GetPostReportsSchema,
	GetPostsReportsSchema,
	UpdatePostReportStatusSchema,
} from '../request-schemas/postReports';
import {
	CreateUserReportSchema,
	DeleteUserReportSchema,
	GetUserReportsSchema,
	GetUsersReportsSchema,
	UpdateUserReportStatusSchema,
} from '../request-schemas/userReports';
import { createReportHandlers } from './createReportHandlers';
import type { TReportStrategy } from './types';

const pathParam = (pathParams: Record<string, string>, key: string): string =>
	pathParams[key] ?? '';

const resolvePostTarget = async (pathParams: Record<string, string>) => {
	const post = await findPostById(pathParam(pathParams, 'postId'), { id: true });
	return post ? { id: post.id } : null;
};

const postReportStrategy: TReportStrategy<PostReport, PostReportCategory> = {
	entityLabel: 'post',
	responseCollectionKey: 'postReports',
	responseCreatedKey: 'newPostReport',
	schemas: {
		create: CreatePostReportSchema,
		getByTarget: GetPostReportsSchema,
		getGeneral: GetPostsReportsSchema,
		delete: DeletePostReportSchema,
		updateStatus: UpdatePostReportStatusSchema,
	},
	resolveCreateTarget: resolvePostTarget,
	resolveGetTarget: resolvePostTarget,
	resolveDeleteTarget: resolvePostTarget,
	missingTargetMessage: (operation) => {
		if (operation === 'get') {
			return 'The post you are trying to fetch reports for does not exist.';
		}
		if (operation === 'delete') {
			return 'The post you are trying to delete a report for does not exist.';
		}
		return 'The post you are trying to report does not exist.';
	},
	create: ({ description, category, targetId }) =>
		createPostReport({ description, category, postId: targetId }),
	findByTargetId: findPostReportsFromPostId,
	findPaginated: findPostReportsViaPagination,
	deleteByIds: deletePostReportByIds,
	updateStatus: updatePostReportStatus,
};

const userReportStrategy: TReportStrategy<UserReport, UserReportCategory> = {
	entityLabel: 'user',
	responseCollectionKey: 'userReports',
	responseCreatedKey: 'newUserReport',
	schemas: {
		create: CreateUserReportSchema,
		getByTarget: GetUserReportsSchema,
		getGeneral: GetUsersReportsSchema,
		delete: DeleteUserReportSchema,
		updateStatus: UpdateUserReportStatusSchema,
	},
	resolveCreateTarget: async (pathParams) => {
		const user = await findUserByName(pathParam(pathParams, 'username'), { id: true });
		return user ? { id: user.id } : null;
	},
	resolveGetTarget: async (pathParams) => {
		const username = pathParam(pathParams, 'username');
		const dbFindFn = UUID_REGEX.test(username) ? findUserById : findUserByName;
		const user = await dbFindFn(username, { id: true });
		return user ? { id: user.id } : null;
	},
	resolveDeleteTarget: async (pathParams) => {
		const user = await findUserByName(pathParam(pathParams, 'username'), { id: true });
		return user ? { id: user.id } : null;
	},
	missingTargetMessage: (operation) => {
		if (operation === 'create') {
			return 'The user you are trying to report does not exist.';
		}
		if (operation === 'delete') {
			return 'The user you are trying to delete a report for does not exist.';
		}
		return 'The user you are trying to fetch reports for does not exist.';
	},
	create: ({ description, category, targetId }) =>
		createUserReport({ description, category, userId: targetId }),
	findByTargetId: findUserReportsFromUserId,
	findPaginated: findUserReportsViaPagination,
	deleteByIds: deleteUserReportByIds,
	updateStatus: async (reportId, status) => {
		return await prisma.$transaction(async (tx) => {
			const updatedReport = await tx.userReport.update({
				where: { id: reportId },
				data: { reviewStatus: status },
			});

			if (status === 'ACCEPTED' && updatedReport.userId) {
				await tx.user.update({
					where: { id: updatedReport.userId },
					data: {
						moderationStatus: 'FLAGGED',
						updatedAt: new Date(),
					},
				});
			}

			return updatedReport;
		});
	},
};

const collectionReportStrategy: TReportStrategy<
	PostCollectionReport,
	PostCollectionReportCategory
> = {
	entityLabel: 'post collection',
	responseCollectionKey: 'postCollectionReports',
	responseCreatedKey: 'newPostCollectionReport',
	schemas: {
		create: CreatePostCollectionReportSchema,
		getByTarget: GetPostCollectionReportsSchema,
		getGeneral: GetPostCollectionsReportsSchema,
		delete: DeletePostCollectionReportSchema,
		updateStatus: UpdatePostCollectionReportStatusSchema,
	},
	resolveCreateTarget: async (pathParams) => {
		const collection = await findCollectionById(pathParam(pathParams, 'collectionId'), {
			id: true,
		});
		return collection ? { id: collection.id } : null;
	},
	resolveGetTarget: async (pathParams) => {
		const collection = await findCollectionById(pathParam(pathParams, 'collectionId'), {
			id: true,
		});
		return collection ? { id: collection.id } : null;
	},
	resolveDeleteTarget: async (pathParams) => {
		const collection = await findCollectionById(pathParam(pathParams, 'collectionId'), {
			id: true,
		});
		return collection ? { id: collection.id } : null;
	},
	missingTargetMessage: (operation) => {
		if (operation === 'create') {
			return 'The post collection you are trying to report does not exist.';
		}
		if (operation === 'delete') {
			return 'The post collection you are trying to delete a report for does not exist.';
		}
		return 'The post collection you are trying to fetch reports for does not exist.';
	},
	create: ({ description, category, targetId }) =>
		createPostCollectionReport({ description, category, postCollectionId: targetId }),
	findByTargetId: findPostCollectionReportsFromCollectionId,
	findPaginated: findPostCollectionsReportsViaPagination,
	deleteByIds: deletePostCollectionReportByIds,
	updateStatus: async (reportId, status) => {
		return await prisma.$transaction(async (tx) => {
			const updatedReport = await tx.postCollectionReport.update({
				where: { id: reportId },
				data: { reviewStatus: status },
			});

			if (status === 'ACCEPTED' && updatedReport.postCollectionId) {
				await tx.postCollection.update({
					where: { id: updatedReport.postCollectionId },
					data: {
						moderationStatus: 'FLAGGED',
						updatedAt: new Date(),
					},
				});
			}

			return updatedReport;
		});
	},
};

const postReportHandlers = createReportHandlers(postReportStrategy);
const userReportHandlers = createReportHandlers(userReportStrategy);
const collectionReportHandlers = createReportHandlers(collectionReportStrategy);

export const handleCreatePostReport = postReportHandlers.handleCreate;
export const handleGetPostReports = postReportHandlers.handleGetByTarget;
export const handleGetPostsReportsGeneral = postReportHandlers.handleGetGeneral;
export const handleDeletePostReport = postReportHandlers.handleDelete;
export const handleUpdatePostReportStatus = postReportHandlers.handleUpdateStatus;

export const handleCreateUserReport = userReportHandlers.handleCreate;
export const handleGetUserReports = userReportHandlers.handleGetByTarget;
export const handleGetUserReportsGeneral = userReportHandlers.handleGetGeneral;
export const handleDeleteUserReport = userReportHandlers.handleDelete;
export const handleUpdateUserReportStatus = userReportHandlers.handleUpdateStatus;

export const handleCreatePostCollectionReport = collectionReportHandlers.handleCreate;
export const handleGetPostCollectionReports = collectionReportHandlers.handleGetByTarget;
export const handleGetPostCollectionsReportsGeneral = collectionReportHandlers.handleGetGeneral;
export const handleDeletePostCollectionReport = collectionReportHandlers.handleDelete;
export const handleUpdatePostCollectionReportStatus = collectionReportHandlers.handleUpdateStatus;
