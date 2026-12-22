import type { UserPreference } from '#generated/prisma/client.ts';
import type { TCollectionOrderByColumn, TPostCollection } from '#lib/shared/types/collections.ts';
import type { TComment, TCommentOrderByColumn } from '#lib/shared/types/comments.ts';
import type { TPost, TPostOrderByColumn } from '#lib/shared/types/posts.ts';
import type { TUser } from '#lib/shared/types/users.ts';

declare global {
	namespace App {
		interface Locals {
			user: TUser;
		}
		interface PageData {
			user: TUser;
			userPreferences?: UserPreference;
			comments?: TComment[];
			posts?: TPost[];
			collections?: TPostCollection[];
			orderBy?: TPostOrderByColumn | TCollectionOrderByColumn | TCommentOrderByColumn;
			ascending?: boolean;
			pageNumber?: number;
		}
	}
}

export {};
