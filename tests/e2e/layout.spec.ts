import { expect, type Page, test } from '@playwright/test';

const SITE_NAME = 'ホシノソフトウェア';
const NOT_FOUND_PATH = '/this-page-does-not-exist/';

// 全ページ共通の土台を確かめる対象(404 ページも含む)
const pages = [
	{ name: 'トップ', path: '/' },
	{ name: '404', path: NOT_FOUND_PATH },
];

/** 記事があれば、最初の 1 件も対象に加える */
async function firstPostPath(page: Page): Promise<string | undefined> {
	await page.goto('/');
	const links = page.locator('.post-card a');
	if ((await links.count()) === 0) return undefined;
	return (await links.first().getAttribute('href')) ?? undefined;
}

async function meta(page: Page, attr: 'property' | 'name', key: string) {
	return page.locator(`meta[${attr}="${key}"]`).getAttribute('content');
}

async function checkCommonLayout(page: Page, path: string) {
	await page.goto(path);

	// ヘッダー: トップへのリンクにした小さなサイト名だけ。ロゴは出さず、区切り線などの帯も付けない
	const header = page.locator('body > header');
	await expect(header).toHaveCount(1);
	const headerLinks = header.locator('a');
	await expect(headerLinks).toHaveCount(1);
	await expect(headerLinks).toHaveAttribute('href', '/');
	await expect(headerLinks).toHaveText(SITE_NAME);
	await expect(header.locator('img, svg')).toHaveCount(0);
	for (const el of [header, header.locator('nav')]) {
		await expect(el).toHaveCSS('border-bottom-style', 'none');
	}

	// フッター: ロゴ(トップへのリンク)、サイトの説明、連絡先のメールアドレス、© 2025 hsnsoft.io
	const footer = page.locator('body > footer');
	const logo = footer.locator('a[href="/"] img');
	await expect(logo).toHaveAttribute('src', '/logo/hsnsoftio-logo.svg');
	await expect(logo).toHaveAttribute('alt', SITE_NAME);
	await logo.scrollIntoViewIfNeeded();
	expect(await logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(
		true,
	);
	await expect(footer).toContainText(
		'ホシノソフトウェアは、ものづくり記、製品レビュー、コラムを配信しているWEBメディアです。',
	);
	await expect(footer.locator('#contact')).toContainText('お仕事のご依頼・お問い合わせ');
	expect(
		await footer.locator('a').evaluateAll((els) => els.map((el) => el.getAttribute('href'))),
	).toEqual(['/', 'mailto:contact@hsnsoft.io', '/', '/', '/security/', '/privacy/']);
	await expect(footer.locator('.footer-links a')).toHaveText([
		SITE_NAME,
		'マガジン',
		'セキュリティ',
		'プライバシーポリシー',
	]);
	await expect(footer.locator('.copyright')).toHaveText('© 2025 hsnsoft.io');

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

test('ヘッダーのサイト名の位置が、トップとほかのページで同じ', async ({ page }) => {
	const positions: { name: string; x: number; y: number }[] = [];
	for (const { name, path } of pages) {
		await page.goto(path);
		const box = (await page.locator('body > header a').boundingBox())!;
		positions.push({ name, x: Math.round(box.x), y: Math.round(box.y) });
	}
	const [top, ...rest] = positions;
	for (const { name, x, y } of rest) {
		expect({ x, y }, `${name} のサイト名の位置が ${top.name} と同じ`).toEqual({
			x: top.x,
			y: top.y,
		});
	}
});

test.describe('幅 375px の画面のフッター', () => {
	test.use({ viewport: { width: 375, height: 812 } });

	test('ロゴの下に説明と連絡先を積み、横スクロールが出ない', async ({ page }) => {
		await page.goto('/');
		const footer = page.locator('body > footer');
		const logo = (await footer.locator('a.footer-logo').boundingBox())!;
		const contact = (await footer.locator('#contact').boundingBox())!;
		expect(contact.y).toBeGreaterThan(logo.y + logo.height);
		const { scrollWidth, clientWidth } = await page.evaluate(() => ({
			scrollWidth: document.documentElement.scrollWidth,
			clientWidth: document.documentElement.clientWidth,
		}));
		expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
	});
});

test('中身が短いページでも、フッターは画面の下端にある', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 1200 });
	await page.goto(NOT_FOUND_PATH);
	const footer = (await page.locator('body > footer').boundingBox())!;
	expect(Math.round(footer.y + footer.height)).toBe(1200);
});
