import type { $Enums } from '#generated/prisma/client.ts';

export const isModerationRole = (role: $Enums.UserRole) => {
	if (role === 'MODERATOR' || role === 'OWNER') {
		return true;
	}

	return false;
};

export const isOwnerRole = (role: $Enums.UserRole) => role === 'OWNER';
