import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { handleCreateUser } from '#lib/server/controllers/users/index.ts';
import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
import { redirect } from '@sveltejs/kit';
import type { Action, Actions, PageServerLoad } from './$types';

const handleRegistration: Action = async (event) => {
	return await handleCreateUser(event);
};

export const actions = {
	default: handleRegistration,
} satisfies Actions;

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user.id !== NULLABLE_USER.id) {
		redirect(HttpStatus.Found, '/');
	}
};
