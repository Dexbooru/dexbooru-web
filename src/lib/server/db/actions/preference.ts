import { Prisma } from '#generated/prisma/client.ts';
import { NULLABLE_USER_USER_PREFERENCES } from '#lib/shared/constants/auth.ts';
import { compareSemver, isValidSemver } from '#lib/shared/helpers/semver.ts';
import prisma from '../prisma';

export const findUserPreferences = async (userId: string) => {
	const preferences = await prisma.userPreference.findFirst({
		where: {
			userId,
		},
	});

	return preferences ?? NULLABLE_USER_USER_PREFERENCES;
};

export const createUserPreferences = async (
	userId: string,
	initialOverrides?: Partial<Omit<Prisma.UserPreferenceCreateInput, 'user' | 'userId'>>,
) => {
	await prisma.userPreference.create({
		data: {
			userId,
			...(initialOverrides ?? {}),
		},
	});
};

export const updateUserPreferences = async (
	userId: string,
	data: Prisma.UserPreferenceUpdateInput | Prisma.UserPreferenceUncheckedCreateInput,
) => {
	const createData: Prisma.UserPreferenceUncheckedCreateInput = {
		...NULLABLE_USER_USER_PREFERENCES,
		...(data as Partial<Prisma.UserPreferenceUncheckedCreateInput>),
		userId,
	};
	await prisma.userPreference.upsert({
		where: {
			userId,
		},
		create: createData,
		update: data,
	});
};

export const enableTwoFactorAuthenticationForSecret = async (
	userId: string,
	expectedTotpSecret: string,
): Promise<boolean> => {
	const result = await prisma.userPreference.updateMany({
		where: {
			userId,
			totpSecret: expectedTotpSecret,
		},
		data: {
			twoFactorAuthenticationEnabled: true,
			updatedAt: new Date(),
		},
	});

	return result.count > 0;
};

export const advanceLastSeenChangelogVersion = async (
	userId: string,
	requestedVersion: string,
): Promise<{ lastSeenChangelogVersion: string; updated: boolean }> => {
	// Lock the row inside a transaction so concurrent acknowledgments cannot regress the watermark.
	return await prisma.$transaction(async (tx) => {
		let lockedRows = await tx.$queryRaw<{ lastSeenChangelogVersion: string | null }[]>(
			Prisma.sql`SELECT "lastSeenChangelogVersion" FROM "UserPreference" WHERE "userId" = ${userId} FOR UPDATE`,
		);

		if (lockedRows.length === 0) {
			const insertResult = await tx.userPreference.createMany({
				data: [
					{
						...NULLABLE_USER_USER_PREFERENCES,
						userId,
						lastSeenChangelogVersion: requestedVersion,
					},
				],
				skipDuplicates: true,
			});

			if (insertResult.count > 0) {
				return { lastSeenChangelogVersion: requestedVersion, updated: true };
			}

			lockedRows = await tx.$queryRaw<{ lastSeenChangelogVersion: string | null }[]>(
				Prisma.sql`SELECT "lastSeenChangelogVersion" FROM "UserPreference" WHERE "userId" = ${userId} FOR UPDATE`,
			);
		}

		const currentLastSeen = lockedRows[0]?.lastSeenChangelogVersion ?? null;
		if (
			currentLastSeen &&
			isValidSemver(currentLastSeen) &&
			compareSemver(requestedVersion, currentLastSeen) <= 0
		) {
			return { lastSeenChangelogVersion: currentLastSeen, updated: false };
		}

		await tx.userPreference.update({
			where: { userId },
			data: { lastSeenChangelogVersion: requestedVersion },
		});

		return { lastSeenChangelogVersion: requestedVersion, updated: true };
	});
};
