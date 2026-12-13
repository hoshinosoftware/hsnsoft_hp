import { expect, test } from '@playwright/test';

// サイトはルート (/) で公開する
const pages = [{ name: 'トップ', path: '/' }];

for (const { name, path } of pages) {
	test.describe(name, () => {
		test('200 を返す', async ({ page }) => {
			const response = await page.goto(path);
			expect(response?.status()).toBe(200);
		});

		test('サイト内リンクが / で始まり、404 にならない', async ({ page, request, baseURL }) => {
			await page.goto(path);
			const origin = new URL(baseURL!).origin;
			const hrefs = await page
				.locator('a[href]')
				.evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));

			const internal = hrefs.filter(
				(href) =>
					!href.startsWith('#') &&
					!/^(mailto|tel|javascript):/.test(href) &&
					new URL(href, page.url()).origin === origin,
			);

			expect(internal.length).toBeGreaterThan(0);
			for (const href of internal) {
				expect(href, `link: ${href}`).toMatch(/^\//);
				const response = await request.get(href);
				expect(response.status(), `link: ${href}`).not.toBe(404);
			}
		});
	});
}

test.describe('メンテナンスモードでないとき', () => {
	test('メンテナンス画面のページ(/maintenance/)は公開せず、サイトマップにも載せない', async ({
		page,
		request,
	}) => {
		expect((await request.get('/maintenance/')).status()).toBe(404);
		const sitemap = await (await request.get('/sitemap-0.xml')).text();
		expect(sitemap).not.toContain('/maintenance/');
		await page.goto('/');
		await expect(page.getByRole('heading', { name: 'Maintenance' })).toHaveCount(0);
	});
});
