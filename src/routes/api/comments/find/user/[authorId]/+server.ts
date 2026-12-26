import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { PUBLIC_AUTHOR_COMMENT_SELECTIONS } from '#lib/server/constants/comments.ts';
import { findCommentsByAuthorId } from '#lib/server/db/actions/comment.ts';
import type { RequestHandler } from '@sveltejs/kit';
import { error } from '@sveltejs/kit';

export const GET: RequestHandler = async ({ params, url }) => {
	const authorId = params.authorId;
	const pageNumber = url.searchParams.get('pageNumber');
	const pageLimit = url.searchParams.get('pageLimit');

	if (!authorId || !pageNumber || !pageLimit) {
		error(
			HttpStatus.BadRequest,
			'At least one of the required parameters was missing for finding the comments of a author!',
		);
	}

	const convertedPageNumber = parseInt(pageNumber);
	const convertedPageLimit = parseInt(pageLimit);
	if (isNaN(convertedPageNumber) || isNaN(convertedPageLimit)) {
		error(
			HttpStatus.BadRequest,
			'The page number and the page limit parameters must be positive whole numbers!',
		);
	}

	const comments = await findCommentsByAuthorId(
		authorId,
		convertedPageNumber,
		convertedPageLimit,
		'createdAt',
		PUBLIC_AUTHOR_COMMENT_SELECTIONS,
	);
	if (!comments) {
		error(HttpStatus.BadRequest, `There is no author with the id: ${authorId} that exists!`);
	}

	return new Response(JSON.stringify(comments));
};
