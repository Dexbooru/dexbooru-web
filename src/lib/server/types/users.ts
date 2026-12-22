import type { Prisma, UserPreference } from '#generated/prisma/client.ts';
import type { TPostCollection } from '#lib/shared/types/collections.ts';
import type { TPost } from '#lib/shared/types/posts.ts';
import type { TUser } from '#lib/shared/types/users.ts';
import type { DefaultArgs } from '@prisma/client/runtime/client.js';

export type TUserSelector = Prisma.UserSelect<DefaultArgs>;

export type TUserExportData = {
	user: TUser;
	friends?: TUser[];
	uploadedPosts?: TPost[];
	likedPosts?: TPost[];
	createdPostCollections?: TPostCollection[];
	preferences?: UserPreference;
};
