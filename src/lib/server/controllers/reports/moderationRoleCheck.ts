import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { isModerationRole } from '#lib/shared/helpers/auth/role.ts';
import type { RequestEvent } from '@sveltejs/kit';
import { findUserById } from '../../db/actions/user';
import { createErrorResponse } from '../../helpers/controllers';
import type { TControllerHandlerVariant } from '../../types/controllers';

export const handleModerationRoleCheck = async (
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
) => {
	const user = await findUserById(event.locals.user.id, { role: true });
	if (!user) {
		return createErrorResponse(handlerType, HttpStatus.NotFound, 'This user does not exist.');
	}

	if (!isModerationRole(user.role)) {
		return createErrorResponse(
			handlerType,
			HttpStatus.Forbidden,
			'You do not have permission to delete post reports.',
		);
	}
};
