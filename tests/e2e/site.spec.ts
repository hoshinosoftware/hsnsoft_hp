import { expect, test } from '@playwright/test';

const BASE_PATH = '/hsnsoft_hp/';

// baseURL は /hsnsoft_hp/ なので、先頭スラッシュなしの相対パスで指定する
const pages = [
	{ name: 'トップ', path: './' },
	{ name: 'ブログ一覧', path: 'blog/' },
];

for (const { name, path } of pages) {
	test.describe(name, () => {
		test('200 を返す', async ({ page }) => {
			const response = await page.goto(path);
			expect(response?.status()).toBe(200);
		});

		test('サイト内リンクがすべて /hsnsoft_hp/ 配下', async ({ page, baseURL }) => {
			await page.goto(path);
			const origin = new URL(baseURL!).origin;
			const hrefs = await page
				.locator('a[href]')
				.evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));

			const internal = hrefs
				.filter((href) => !href.startsWith('#') && !/^(mailto|tel|javascript):/.test(href))
				.map((href) => new URL(href, page.url()))
				.filter((url) => url.origin === origin);

			expect(internal.length).toBeGreaterThan(0);
			for (const url of internal) {
				expect(url.pathname, `link: ${url.href}`).toMatch(new RegExp(`^${BASE_PATH}`));
			}
		});
	});
}
