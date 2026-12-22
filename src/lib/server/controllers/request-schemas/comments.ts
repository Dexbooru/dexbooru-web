import { PageNumberSchema, BoolStrSchema } from '#lib/server/constants/reusableSchemas.ts';
import { getApplicationConfigurationSync } from '#lib/server/applicationConfiguration/index.ts';
import type { TRequestSchema } from '#lib/server/types/controllers.ts';
import { z } from 'zod';

const GeneralCommentsSchema = {
	urlSearchParams: z.object({
		pageNumber: PageNumberSchema,
		ascending: BoolStrSchema,
		orderBy: z.enum(['createdAt', 'updatedAt']).default('createdAt'),
	}),
} satisfies TRequestSchema;

const DeletePostCommentsSchema = {
	pathParams: z.object({
		postId: z.string().uuid(),
	}),
	urlSearchParams: z.object({
		commentId: z.string().uuid(),
	}),
} satisfies TRequestSchema;

const EditPostCommentsSchmea = {
	pathParams: z.object({
		postId: z.string().uuid(),
	}),
	body: z.object({
		commentId: z.string().uuid(),
		content: z
			.string()
			.trim()
			.min(1, 'The comment content cannot be empty')
			.refine(
				(val) => val.length <= getApplicationConfigurationSync().maximumCommentContentLength,
				{
					message: `The maximum content length for a comment is: ${getApplicationConfigurationSync().maximumCommentContentLength} characters`,
				},
			),
	}),
} satisfies TRequestSchema;

const GetPostCommentsSchema = {
	urlSearchParams: z.object({
		pageNumber: PageNumberSchema,
		parentCommentId: z.string().optional().default('null'),
	}),
	pathParams: z.object({
		postId: z.string().uuid(),
	}),
} satisfies TRequestSchema;

const CreateCommentSchema = {
	pathParams: z.object({
		postId: z.string().uuid(),
	}),
	body: z.object({
		parentCommentId: z.union([z.string(), z.null()]),
		content: z
			.string()
			.trim()
			.min(1, 'The comment content cannot be empty')
			.refine(
				(val) => val.length <= getApplicationConfigurationSync().maximumCommentContentLength,
				{
					message: `The maximum content length for a comment is: ${getApplicationConfigurationSync().maximumCommentContentLength} characters`,
				},
			),
	}),
} satisfies TRequestSchema;

const GetCommentSchema = {
	pathParams: z.object({
		commentId: z.string().uuid(),
	}),
} satisfies TRequestSchema;

export {
	CreateCommentSchema,
	DeletePostCommentsSchema,
	EditPostCommentsSchmea,
	GeneralCommentsSchema,
	GetPostCommentsSchema,
	GetCommentSchema,
};
