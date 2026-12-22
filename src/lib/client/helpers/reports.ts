import type {
	PostCollectionReportCategory,
	PostReportCategory,
	UserReportCategory,
} from '#generated/prisma/browser.ts';
import { capitalize } from '#lib/shared/helpers/util.ts';

export const normalizeReportReasonName = (
	reasonCategory: UserReportCategory | PostReportCategory | PostCollectionReportCategory,
) => {
	return capitalize(reasonCategory).replaceAll('_', ' ');
};
