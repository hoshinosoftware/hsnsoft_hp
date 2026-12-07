import { expect, test } from '@playwright/test';

test.describe('トップ(連絡先)', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/');
	});

	test('contact@hsnsoft.io への mailto のリンクがある', async ({ page }) => {
		const link = page.locator('main a[href="mailto:contact@hsnsoft.io"]');
		await expect(link).toHaveCount(1);
		await expect(link).toBeVisible();
		await expect(link).toHaveText('contact@hsnsoft.io');
	});

	test('メールのリンクに下線がない', async ({ page }) => {
		await expect(page.locator('main a')).toHaveCSS('text-decoration-line', 'none');
	});

	test('本文は「お仕事のご依頼・お問い合わせ」の見出しと mailto のリンクだけ', async ({ page }) => {
		const main = page.locator('main');
		await expect(
			main.getByRole('heading', { level: 2, name: 'お仕事のご依頼・お問い合わせ' }),
		).toBeVisible();
		await expect(main.locator('a')).toHaveCount(1);
		await expect(main.locator('p')).toHaveCount(0);
		await expect(page.getByText('Coming Soon')).toHaveCount(0);
		await expect(page.getByText('準備中')).toHaveCount(0);
	});

	test('h1 は読み上げソフトには読まれ、画面には表示されない', async ({ page }) => {
		const h1 = page.getByRole('heading', { level: 1 });
		await expect(h1).toHaveCount(1);
		await expect(h1).not.toHaveText('');
		const box = await h1.boundingBox();
		expect(box!.width).toBeLessThanOrEqual(1);
		expect(box!.height).toBeLessThanOrEqual(1);
	});
});
