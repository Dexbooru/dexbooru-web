import type { PostCollectionReport, PostReport, UserReport } from '#generated/prisma/browser.ts';
import type { TPost } from './posts';
import type { TModeratorUser } from './users';

export type TModerationPaginationData = {
	moderators: TModeratorUser[];
	postReportPageNumber: number;
	userReportPageNumber: number;
	postCollectionReportPageNumber: number;
	pendingPostsPageNumber: number;
	postReports: PostReport[];
	userReports: UserReport[];
	postCollectionReports: PostCollectionReport[];
	pendingPosts: TPost[];
};
