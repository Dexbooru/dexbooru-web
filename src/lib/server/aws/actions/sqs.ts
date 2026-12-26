import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import type { Post } from '#generated/prisma/client.ts';
import { AWS_SQS_POST_CLASSIFICATION_QUEUE_URL } from '#lib/server/runtimeEnv.ts';
import type { TPostImageSqsMessage } from '#lib/server/types/aws.ts';
import { ORIGINAL_IMAGE_SUFFIX } from '#lib/shared/constants/images.ts';
import { SendMessageCommand, type SendMessageCommandInput } from '@aws-sdk/client-sqs';
import sqsClient from '../sqs';

export const enqueueUploadedPostImage = async (
	postImageInput: TPostImageSqsMessage,
): Promise<boolean> => {
	const rawMessageStream = JSON.stringify(postImageInput);
	const params: SendMessageCommandInput = {
		MessageBody: rawMessageStream,
		QueueUrl: AWS_SQS_POST_CLASSIFICATION_QUEUE_URL,
	};
	const response = await sqsClient.send(new SendMessageCommand(params));
	return response.$metadata.httpStatusCode === HttpStatus.Ok;
};

export const enqueueBatchUploadedPostImages = async (
	post: Pick<Post, 'id' | 'imageUrls'>,
): Promise<boolean> => {
	const postImageUrls = post.imageUrls;
	const originalSizedImageUrls = postImageUrls.filter((imageUrl) =>
		imageUrl.endsWith(ORIGINAL_IMAGE_SUFFIX),
	);

	const postImageInputs: TPostImageSqsMessage[] = originalSizedImageUrls.map((imageUrl) => ({
		postId: post.id,
		imageUrl,
	}));

	await Promise.allSettled(
		postImageInputs.map(async (postImageInput) => {
			return enqueueUploadedPostImage(postImageInput);
		}),
	);

	return true;
};
