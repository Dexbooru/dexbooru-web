import { expect } from '@playwright/test';
import { Given, Then, When } from '../fixtures';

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
});

Then(
	'every displayed changelog entry should be tagged {string}',
	async ({ page }, categoryLabel: string) => {
		const items = page.locator('main ul li');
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
