import type { PasswordRecoveryAttempt } from '#generated/prisma/client.ts';
import {
	handleGetPasswordRecoverySession,
	handlePasswordUpdateAccountRecovery,
} from '#lib/server/controllers/users/index.ts';
import type { TUser } from '#lib/shared/types/users.ts';
import type { Actions, PageServerLoad } from './$types';

export const actions: Actions = {
	default: async (event) => {
		return await handlePasswordUpdateAccountRecovery(event);
	},
};

export const load: PageServerLoad = async (event) => {
	return (await handleGetPasswordRecoverySession(event)) as {
		recoveryAttempt: PasswordRecoveryAttempt & { user: TUser };
	};
};
