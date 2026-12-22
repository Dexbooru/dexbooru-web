import { handleVerifyEmail } from '#lib/server/controllers/users/emailVerification.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	await handleVerifyEmail(event);
};
