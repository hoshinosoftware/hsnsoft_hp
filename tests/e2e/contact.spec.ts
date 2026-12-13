import { expect, test } from '@playwright/test';

// 連絡先は、全ページのフッターに置く(トップの連絡先のページはない)
const pages = [
	{ name: 'トップ', path: '/' },
	{ name: '404', path: '/this-page-does-not-exist/' },
];

for (const { name, path } of pages) {
	test.describe(`${name}(フッターの連絡先)`, () => {
		test.beforeEach(async ({ page }) => {
			await page.goto(path);
		});

		test('「お仕事のご依頼・お問い合わせ」と、contact@hsnsoft.io への mailto のリンクがある', async ({
			page,
		}) => {
			const footer = page.locator('body > footer');
			await expect(footer.locator('#contact')).toContainText('お仕事のご依頼・お問い合わせ');
			const link = footer.locator('a[href="mailto:contact@hsnsoft.io"]');
			await expect(link).toHaveCount(1);
			await expect(link).toBeVisible();
			await expect(link).toHaveText('contact@hsnsoft.io');
		});
	});
}

test('トップの h1 は読み上げソフトには読まれ、画面には表示されない', async ({ page }) => {
	await page.goto('/');
	const h1 = page.getByRole('heading', { level: 1 });
	await expect(h1).toHaveCount(1);
	await expect(h1).not.toHaveText('');
	const box = await h1.boundingBox();
	expect(box!.width).toBeLessThanOrEqual(1);
	expect(box!.height).toBeLessThanOrEqual(1);
});

test('前のトップの連絡先(/#contact)を開いても、フッターの連絡先が見える', async ({ page }) => {
	await page.goto('/#contact');
	await expect(page.locator('#contact a[href^="mailto:"]')).toBeInViewport();
});
