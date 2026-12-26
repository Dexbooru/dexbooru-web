import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent }) => {
	const { user } = await parent();
	if (user.id !== NULLABLE_USER.id) {
		redirect(HttpStatus.Found, `/profile/${user.username}`);
	}

	redirect(HttpStatus.Found, '/');
};
