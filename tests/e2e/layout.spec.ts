import { expect, type Page, test } from '@playwright/test';

const SITE_NAME = 'ホシノソフトウェア';
const NOT_FOUND_PATH = '/this-page-does-not-exist/';

// 全ページ共通の土台を確かめる対象(404 ページも含む)
const pages = [
	{ name: 'トップ', path: '/' },
	{ name: 'マガジン', path: '/magazine/' },
	{ name: '404', path: NOT_FOUND_PATH },
];

/** 記事があれば、最初の 1 件も対象に加える */
async function firstPostPath(page: Page): Promise<string | undefined> {
	await page.goto('/magazine/');
	const links = page.locator('.magazine-featured a, .post-card a');
	if ((await links.count()) === 0) return undefined;
	return (await links.first().getAttribute('href')) ?? undefined;
}

async function meta(page: Page, attr: 'property' | 'name', key: string) {
	return page.locator(`meta[${attr}="${key}"]`).getAttribute('content');
}

async function checkCommonLayout(page: Page, path: string) {
	await page.goto(path);

	// ヘッダー: トップとマガジンへのリンクだけ。サイト名とロゴは出さない
	const header = page.locator('body > header');
	await expect(header).toHaveCount(1);
	const headerLinks = header.locator('a');
	await expect(headerLinks).toHaveCount(2);
	expect(await headerLinks.evaluateAll((els) => els.map((el) => el.getAttribute('href')))).toEqual([
		'/',
		'/magazine/',
	]);
	await expect(header).not.toContainText(SITE_NAME);
	await expect(header.locator('img, svg')).toHaveCount(0);

	// フッター: © 2025 hsnsoft.io だけ(GitHub はトップの連絡先に置く)
	const footer = page.locator('body > footer');
	await expect(footer).toHaveText('© 2025 hsnsoft.io');
	await expect(footer.locator('a')).toHaveCount(0);

	// OGP と Twitter Card
	const ogImage = await meta(page, 'property', 'og:image');
	expect(ogImage, 'og:image がある').toBeTruthy();
	expect(new URL(ogImage!).pathname).toBe('/ogp/hsnsoftio-ogp.png');
	expect(await meta(page, 'property', 'og:site_name')).toBe(SITE_NAME);
	expect(await meta(page, 'name', 'twitter:card')).toBe('summary_large_image');
}

for (const { name, path } of pages) {
	test(`${name}: ヘッダー、フッター、OGP が揃っている`, async ({ page }) => {
		await checkCommonLayout(page, path);
	});
}

test('トップ: サイトの説明文を meta description と og:description に出す', async ({ page }) => {
	const description =
		'ホシノソフトウェアは、ものづくり記、製品レビュー、コラムを配信しているWEBメディアです。';
	await page.goto('/');
	expect(await meta(page, 'name', 'description')).toBe(description);
	expect(await meta(page, 'property', 'og:description')).toBe(description);
});

test('記事: ヘッダー、フッター、OGP が揃っている', async ({ page }) => {
	const path = await firstPostPath(page);
	test.skip(!path, '記事がまだない');
	await checkCommonLayout(page, path!);
});

test('既定の og:image の画像が配信されている', async ({ request }) => {
	const response = await request.get('/ogp/hsnsoftio-ogp.png');
	expect(response.status()).toBe(200);
	expect(response.headers()['content-type']).toContain('image/png');
});

test('存在しないパスを開くと、独自の 404 ページが表示される', async ({ page }) => {
	const response = await page.goto(NOT_FOUND_PATH);
	expect(response?.status()).toBe(404);
	await expect(page.locator('h1')).toHaveText('ページが見つかりません');
	await expect(page).toHaveTitle(`ページが見つかりません | ${SITE_NAME}`);
});

test('ヘッダーのリンクの位置が、トップとほかのページで同じ', async ({ page }) => {
	// 書体の違いで文字の箱の大きさが変わるため、リンクを並べた枠(li)の位置で比べる
	const positions: { name: string; boxes: { x: number; y: number }[] }[] = [];
	for (const { name, path } of pages) {
		await page.goto(path);
		const boxes = await page.locator('body > header li').evaluateAll((els) =>
			els.map((el) => {
				const { x, y } = el.getBoundingClientRect();
				return { x: Math.round(x), y: Math.round(y) };
			}),
		);
		positions.push({ name, boxes });
	}
	const [top, ...rest] = positions;
	for (const { name, boxes } of rest) {
		// 先頭(トップ)の位置は同じ。2 つ目は文字幅の差で横にずれうるので縦位置だけ比べる
		expect(boxes[0], `${name} の「トップ」の位置が ${top.name} と同じ`).toEqual(top.boxes[0]);
		expect(boxes[1].y, `${name} の「マガジン」の縦位置が ${top.name} と同じ`).toBe(top.boxes[1].y);
	}
});
