import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import type { RequestEvent } from '@sveltejs/kit';
import { findUserById } from '../../db/actions/user';
import { createErrorResponse } from '../../helpers/controllers';
import type { TControllerHandlerVariant } from '../../types/controllers';

export const handleOwnerRoleCheck = async (
	event: RequestEvent,
	handlerType: TControllerHandlerVariant,
) => {
	const user = await findUserById(event.locals.user.id, { role: true });
	if (!user) {
		return createErrorResponse(handlerType, HttpStatus.NotFound, 'This user does not exist.');
	}

	if (user.role !== 'OWNER') {
		return createErrorResponse(
			handlerType,
			HttpStatus.Forbidden,
			'This action is restricted to the site owner.',
		);
	}
};
