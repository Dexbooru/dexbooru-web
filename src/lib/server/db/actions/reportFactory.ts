import type { ModerationReportStatus } from '#generated/prisma/client.ts';
import { MAXIMUM_REPORTS_PER_PAGE } from '#lib/shared/constants/reports.ts';

type TReportDelegate<TReport> = {
	findMany(args: {
		where?: Record<string, unknown>;
		skip?: number;
		take?: number;
		orderBy?: { createdAt: 'desc' | 'asc' };
	}): Promise<TReport[]>;
	findUnique(args: { where: { id: string } }): Promise<TReport | null>;
	create(args: { data: Record<string, unknown> }): Promise<TReport>;
	delete(args: { where: Record<string, unknown> }): Promise<TReport>;
	update(args: {
		where: { id: string };
		data: { reviewStatus: ModerationReportStatus };
	}): Promise<TReport>;
};

export function createReportActions<TCategory, TReport>(
	delegate: TReportDelegate<TReport>,
	foreignKey: string,
) {
	const findPaginated = async (
		pageNumber: number,
		reviewStatus: ModerationReportStatus,
		category: TCategory | undefined,
	): Promise<TReport[]> => {
		return await delegate.findMany({
			where: {
				reviewStatus,
				...(category ? { category } : {}),
			},
			skip: pageNumber * MAXIMUM_REPORTS_PER_PAGE,
			take: MAXIMUM_REPORTS_PER_PAGE,
			orderBy: {
				createdAt: 'desc',
			},
		});
	};

	const findByTargetId = async (targetId: string): Promise<TReport[]> => {
		return await delegate.findMany({
			where: {
				[foreignKey]: targetId,
			},
		});
	};

	const create = async ({
		description,
		category,
		targetId,
	}: {
		description: string | null | undefined;
		category: TCategory;
		targetId: string | null;
	}): Promise<TReport> => {
		return await delegate.create({
			data: {
				description,
				category,
				[foreignKey]: targetId,
			},
		});
	};

	const deleteByIds = async (targetId: string, reportId: string): Promise<TReport> => {
		return await delegate.delete({
			where: {
				id: reportId,
				[foreignKey]: targetId,
			},
		});
	};

	const findById = async (reportId: string): Promise<TReport | null> => {
		return await delegate.findUnique({
			where: { id: reportId },
		});
	};

	const updateStatus = async (
		reportId: string,
		status: ModerationReportStatus,
	): Promise<TReport> => {
		return await delegate.update({
			where: { id: reportId },
			data: { reviewStatus: status },
		});
	};

	return {
		findPaginated,
		findByTargetId,
		create,
		deleteByIds,
		findById,
		updateStatus,
	};
}
