import type { Prisma, UserPreference } from '#generated/prisma/client.ts';
import type { TPostCollection } from '#lib/shared/types/collections.ts';
import type { TPost } from '#lib/shared/types/posts.ts';
import type { TUser } from '#lib/shared/types/users.ts';

export type TUserSelector = Prisma.UserSelect;

export type TUserExportData = {
	user: TUser;
	friends?: TUser[];
	uploadedPosts?: TPost[];
	likedPosts?: TPost[];
	createdPostCollections?: TPostCollection[];
	preferences?: UserPreference;
};
