import type { Prisma } from '$generated/prisma/client';
import { NULLABLE_USER_USER_PREFERENCES } from '$lib/shared/constants/auth';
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
