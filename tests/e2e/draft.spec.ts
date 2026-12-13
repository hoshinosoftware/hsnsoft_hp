import { expect, test } from '@playwright/test';

// 見本の記事 src/content/blog/sample-build-log/ は draft: true なので、本番のビルドに出ない
const DRAFT_PATH = '/magazine/sample-build-log/';

test.describe('draft の記事', () => {
	test('記事のページを作らない', async ({ request }) => {
		const response = await request.get(DRAFT_PATH);
		expect(response.status()).toBe(404);
	});

	test('一覧に出さない', async ({ page }) => {
		await page.goto('/magazine/');
		await expect(page.locator(`a[href="${DRAFT_PATH}"]`)).toHaveCount(0);
	});

	test('RSS と sitemap に出さない', async ({ request }) => {
		for (const path of ['/rss.xml', '/sitemap-0.xml']) {
			const response = await request.get(path);
			expect(response.status(), path).toBe(200);
			expect(await response.text(), path).not.toContain(DRAFT_PATH);
		}
	});
});
