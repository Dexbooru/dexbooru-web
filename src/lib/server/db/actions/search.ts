import { Prisma } from '#generated/prisma/client.ts';
import type {
	TAppSearchResult,
	TArtistSearchResult,
	TPostCollectionSearchResults,
	TPostSearchResults,
	TTagSearchResult,
	TUserSearchResults,
} from '#lib/shared/types/search.ts';
import prisma from '../prisma';

export async function searchForTags(query: string, limit: number): Promise<TAppSearchResult> {
	const searchStatement = Prisma.sql`
      SELECT
          t."id", t."name", t."postCount"
      FROM 
          "Tag" t
      WHERE
          t."searchable" @@ phraseto_tsquery('english', ${query}) OR
          LOWER(t."name") ILIKE ${`%${query}%`} OR
          LOWER(t."id") ILIKE ${`%${query}%`}
      LIMIT 
          ${limit}
    `;

	const results = await prisma.$queryRaw<TTagSearchResult[]>(searchStatement);
	return { tags: results };
}

export async function searchForArtists(query: string, limit: number): Promise<TAppSearchResult> {
	const searchStatement = Prisma.sql`
      SELECT
          a."id", a."name", a."postCount"
      FROM 
          "Artist" a
      WHERE
          a."searchable" @@ phraseto_tsquery('english', ${query}) OR
          LOWER(a."name") ILIKE ${`%${query}%`} OR
          LOWER(a."id") ILIKE ${`%${query}%`}
      LIMIT 
          ${limit}
    `;

	const results = await prisma.$queryRaw<TArtistSearchResult[]>(searchStatement);
	return { artists: results };
}

export async function searchForCollections(
	query: string,
	limit: number,
): Promise<TAppSearchResult> {
	const searchStatement = Prisma.sql`
     SELECT
        c."id", 
        c."title", 
        c."description",
        c."createdAt",
        u."username" AS "uploaderName", 
        u."profilePictureUrl" AS "uploaderProfilePictureUrl"
     FROM 
        "PostCollection" c
     INNER JOIN 
        "User" u
     ON
        c."authorId" = u."id"
     WHERE
        c."searchable" @@ phraseto_tsquery('english', ${query}) OR
        LOWER(c."id") ILIKE ${`%${query}%`} OR
        LOWER(c."title") ILIKE ${`%${query}%`} OR
        LOWER(u."username") ILIKE ${`%${query}%`} OR
        LOWER(u."id") ILIKE ${`%${query}%`}
     LIMIT 
        ${limit}
    `;

	const results = await prisma.$queryRaw<TPostCollectionSearchResults>(searchStatement);
	return { collections: results };
}

export async function searchForPosts(
	query: string,
	limit: number,
	includeRejectedPosts = false,
): Promise<TAppSearchResult> {
	const moderationFilter = includeRejectedPosts
		? Prisma.empty
		: Prisma.sql`AND p."moderationStatus" IN ('PENDING', 'APPROVED')`;
	const searchStatement = Prisma.sql`
      SELECT
          p."id", 
          p."description", 
          p."createdAt", 
          u."username" AS "uploaderName",
          u."profilePictureUrl" AS "uploaderProfilePictureUrl"
      FROM 
          "Post" p
      INNER JOIN 
        "User" u
      ON
        p."authorId" = u."id"
      WHERE
        (
          p."searchable" @@ phraseto_tsquery('english', ${query}) OR
          LOWER(p."id") ILIKE ${`%${query}%`} OR
          LOWER(p."description") ILIKE ${`%${query}%`} OR
          LOWER(u."username") ILIKE ${`%${query}%`} OR
          LOWER(u."id") ILIKE ${`%${query}%`}
        )
        ${moderationFilter}
      LIMIT 
          ${limit}
    `;

	const results = await prisma.$queryRaw<TPostSearchResults>(searchStatement);
	return { posts: results };
}

export async function searchForUsers(query: string, limit: number): Promise<TAppSearchResult> {
	const searchStatement = Prisma.sql`
     SELECT
        u."id", u."username", u."profilePictureUrl", u."createdAt" 
     FROM 
        "User" u
     WHERE
        u."searchable" @@ phraseto_tsquery('english', ${query}) OR
        LOWER(u."id") ILIKE ${`%${query}%`} OR
        LOWER(u."username") ILIKE ${`%${query}%`}
     LIMIT 
        ${limit}
    `;

	const results = await prisma.$queryRaw<TUserSearchResults>(searchStatement);
	return { users: results };
}

export async function searchAllSections(
	query: string,
	limit: number,
	includeRejectedPosts = false,
): Promise<TAppSearchResult> {
	const [usersResult, postsResult, collectionsResult, tagsResult, artistsResult] =
		await Promise.all([
			searchForUsers(query, limit),
			searchForPosts(query, limit, includeRejectedPosts),
			searchForCollections(query, limit),
			searchForTags(query, limit),
			searchForArtists(query, limit),
		]);

	return {
		posts: postsResult.posts,
		users: usersResult.users,
		tags: tagsResult.tags,
		artists: artistsResult.artists,
		collections: collectionsResult.collections,
	};
}
