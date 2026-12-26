import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { handleSendForgotPasswordEmail } from '#lib/server/controllers/users/index.ts';
import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
import { redirect } from '@sveltejs/kit';
import type { Action, Actions, PageServerLoad } from './$types';

const sendAccountRecoveryEmail: Action = async (event) => {
	return await handleSendForgotPasswordEmail(event);
};

export const actions: Actions = {
	default: sendAccountRecoveryEmail,
};

export const load: PageServerLoad = async (event) => {
	if (event.locals.user.id !== NULLABLE_USER.id) {
		redirect(HttpStatus.Found, '/');
	}
};
