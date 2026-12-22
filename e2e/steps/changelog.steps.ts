import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { expect } from '@playwright/test';
import { PrismaClient } from '../../src/generated/prisma/client';
import { After, Given, Then, When } from '../fixtures';

const usersToRestore: { userId: string; previousLastSeen: string | null }[] = [];

const withPrisma = async <T>(fn: (prisma: PrismaClient) => Promise<T>): Promise<T> => {
	const connectionString = process.env.DATABASE_URL;
	if (!connectionString) {
		throw new Error('DATABASE_URL must be set to manage changelog E2E test state.');
	}
	const adapter = new PrismaPg({ connectionString });
	const prisma = new PrismaClient({ adapter });
	await prisma.$connect();
	try {
		return await fn(prisma);
	} finally {
		await prisma.$disconnect();
	}
};

// eslint-disable-next-line no-empty-pattern
Given('user {string} has not seen the latest changelog', async ({}, username: string) => {
	await withPrisma(async (prisma) => {
		const user = await prisma.user.findUnique({
			where: { username },
			select: {
				id: true,
				preferences: { select: { lastSeenChangelogVersion: true } },
			},
		});
		if (!user) {
			throw new Error(`Seeded E2E user "${username}" not found.`);
		}

		usersToRestore.push({
			userId: user.id,
			previousLastSeen: user.preferences?.lastSeenChangelogVersion ?? null,
		});

		await prisma.userPreference.upsert({
			where: { userId: user.id },
			create: {
				userId: user.id,
				lastSeenChangelogVersion: null,
			},
			update: {
				lastSeenChangelogVersion: null,
			},
		});
	});
});

After(async () => {
	if (usersToRestore.length === 0) return;

	const pendingRestores = usersToRestore.splice(0);
	await withPrisma(async (prisma) => {
		for (const { userId, previousLastSeen } of pendingRestores) {
			await prisma.userPreference.updateMany({
				where: { userId },
				data: { lastSeenChangelogVersion: previousLastSeen },
			});
		}
	});
});

Given('I am on the changelog page', async ({ page }) => {
	await page.goto('/changelog');
	await expect(page.getByRole('heading', { name: 'Changelog', exact: true })).toBeVisible();
});

When('I navigate to the changelog page', async ({ page }) => {
	await page.goto('/changelog');
	await expect(page.getByRole('heading', { name: 'Changelog', exact: true })).toBeVisible();
});

When('I navigate to the instance configuration page', async ({ page }) => {
	await page.goto('/admin/instance-configuration');
	await expect(page.getByRole('heading', { name: 'Instance Configuration' })).toBeVisible();
});

Then('I should see the current release version heading', async ({ page }) => {
	await expect(page.locator('a[href^="#v"]').first()).toBeVisible();
});

Then('I should not see admin-only changelog badges', async ({ page }) => {
	await expect(page.locator('li').getByText('Admin', { exact: true })).toHaveCount(0);
});

Then('I should see admin-scoped changelog entries', async ({ page }) => {
	await expect(page.locator('li').getByText('Admin', { exact: true }).first()).toBeVisible();
});

When('I filter the changelog by category {string}', async ({ page }, categoryLabel: string) => {
	await page.getByRole('link', { name: categoryLabel, exact: true }).click();
	await expect(page).toHaveURL(/\/changelog\?category=/);
});

Then(
	'every displayed changelog entry should be tagged {string}',
	async ({ page }, categoryLabel: string) => {
		const items = page.locator('main ul li');
		await expect(items.first()).toBeVisible();
		const count = await items.count();
		expect(count).toBeGreaterThan(0);
		for (let i = 0; i < count; i++) {
			await expect(items.nth(i).getByText(categoryLabel, { exact: true })).toBeVisible();
		}
	},
);

Then("I should see the What's New modal", async ({ page }) => {
	await expect(page.locator('#changelog-modal-acknowledge')).toBeVisible();
});

When("I acknowledge the What's New modal", async ({ page }) => {
	await page.locator('#changelog-modal-acknowledge').click();
});

Then("the What's New modal should be closed", async ({ page }) => {
	await expect(page.locator('#changelog-modal-acknowledge')).toBeHidden();
});

When('I reload the page', async ({ page }) => {
	await page.reload();
});

Then("the What's New modal should remain closed", async ({ page }) => {
	await expect(page.locator('#changelog-modal-acknowledge')).toBeHidden();
});

Then('I should see the Changelog configuration tab', async ({ page }) => {
	await expect(page.getByRole('tab', { name: 'Changelog' })).toBeVisible();
});
