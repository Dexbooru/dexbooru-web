import type { UserPreference } from '#generated/prisma/client.ts';
import type {
	TCollectionListItem,
	TCollectionOrderByColumn,
} from '#lib/shared/types/collections.ts';
import type { TCommentOrderByColumn, TGeneralComment } from '#lib/shared/types/comments.ts';
import type { TPageLoadPost, TPostOrderByColumn } from '#lib/shared/types/posts.ts';
import type { TUser } from '#lib/shared/types/users.ts';

declare global {
	namespace App {
		interface Locals {
			user: TUser;
			requestId?: string;
		}
		interface PageData {
			user: TUser;
			userPreferences?: UserPreference;
			comments?: TGeneralComment[];
			posts?: TPageLoadPost[];
			collections?: TCollectionListItem[];
			orderBy?: TPostOrderByColumn | TCollectionOrderByColumn | TCommentOrderByColumn;
			ascending?: boolean;
			pageNumber?: number;
		}
	}
}

export {};
