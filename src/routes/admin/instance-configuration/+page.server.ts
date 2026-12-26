import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { getApplicationConfiguration } from '#lib/server/applicationConfiguration/index.ts';
import { listAvailableSauceNaoIndexes } from '#lib/server/db/actions/sauceNaoIndex.ts';
import { NULLABLE_USER } from '#lib/shared/constants/auth.ts';
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const parentData = await event.parent();
	if (parentData.user.id === NULLABLE_USER.id) {
		redirect(HttpStatus.Found, '/login');
	}

	if (parentData.user.role !== 'OWNER') {
		redirect(HttpStatus.Found, '/');
	}

	const [applicationConfiguration, sauceNaoIndexes] = await Promise.all([
		getApplicationConfiguration(),
		listAvailableSauceNaoIndexes(),
	]);

	return {
		applicationConfiguration,
		sauceNaoIndexes,
	};
};
