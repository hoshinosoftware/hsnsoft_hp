import { expect, test } from '@playwright/test';

// メンテナンスモード(HSNSOFT_MAINTENANCE=1)でビルドしたサイトのテスト(playwright.config.ts の maintenance)

/** トップ、記事、連載、タグ、新着の 2 ページ目、前の URL(リダイレクト)、存在しない URL */
const PATHS = [
	'/',
	'/magazine/series-part-1/',
	'/magazine/series/',
	'/magazine/series/fixture-series/',
	'/magazine/tags/%E9%85%8D%E7%B7%9A/',
	'/magazine/page/2/',
	'/blog/',
	'/no-such-page/',
];

test('どのページを開いても、メンテナンス画面を出す', async ({ page }) => {
	for (const path of PATHS) {
		await page.goto(path);
		await expect(page.getByRole('heading', { level: 1 }), path).toHaveText('Maintenance');
		await expect(page.locator('main'), path).toContainText('メンテナンスを行っています');
		await expect(page, path).toHaveTitle('メンテナンス中 | ホシノソフトウェア');
		// 記事やマガジンの中身は出さない
		await expect(page.locator('.post-card, .series-shelf, article'), path).toHaveCount(0);
	}
});

test('メンテナンス画面に、問い合わせ先と著作権表記を出す', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('link', { name: 'contact@hsnsoft.io' })).toHaveAttribute(
		'href',
		'mailto:contact@hsnsoft.io',
	);
	await expect(page.locator('footer')).toContainText('© 2025 hsnsoft.io');
	// すべての URL で同じ HTML を使うので、canonical は置かない
	await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});

test('RSS と robots.txt は、HTML でないのでそのまま残す', async ({ request }) => {
	const rss = await request.get('/rss.xml');
	expect(rss.status()).toBe(200);
	expect(await rss.text()).toContain('<rss');
	expect((await request.get('/robots.txt')).status()).toBe(200);
});

test('メンテナンス画面のページ(/maintenance/)そのものは残さない', async ({ request }) => {
	const response = await request.get('/maintenance/');
	// 存在しない URL なので、404 の HTML(= メンテナンス画面)が返る
	expect(response.status()).toBe(404);
});

test('幅 375px の画面でも、横スクロールが出ない', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/');
	const { scrollWidth, clientWidth } = await page.evaluate(() => ({
		scrollWidth: document.documentElement.scrollWidth,
		clientWidth: document.documentElement.clientWidth,
	}));
	expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});
