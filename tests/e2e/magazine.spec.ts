import { expect, type Page, test } from '@playwright/test';

// テスト用の記事(tests/fixtures/content/)でビルドしたサイトを使う(playwright.config.ts の article)。
// 新しい順: series-part-3, sponsored-review, series-part-2, tag-only-column(featured), series-part-1, lonely-column
const BLOG = '/blog/';
const SERIES = '/blog/series/fixture-series/';
const TAG_SOLAR = `/blog/tags/${encodeURIComponent('ソーラー')}/`;
const TAG_WIRING = `/blog/tags/${encodeURIComponent('配線')}/`;

async function hrefs(page: Page, selector: string) {
	return page
		.locator(selector)
		.evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));
}

test.describe('ブログの一覧(表紙)', () => {
	test('先頭に、featured: true のうち最新の記事を、特集として大きく出す', async ({ page }) => {
		await page.goto(BLOG);
		const featured = page.getByRole('region', { name: '特集' });
		// もっと新しい記事があっても、featured の記事を選ぶ
		await expect(featured.locator('a')).toHaveAttribute('href', '/blog/tag-only-column/');
		await expect(featured.getByRole('heading', { level: 3 })).toHaveText('同じタグのテストコラム');
		await expect(featured.locator('img')).toHaveAttribute('alt', 'コラムのカバー画像');
		await expect(featured.locator('.badge').first()).toHaveText('コラム');
		await expect(featured.locator('time')).toHaveAttribute('datetime', '2026-11-05T00:00:00.000Z');

		// 特集は、連載の棚と新着より前にあり、新着のカードより大きい
		const sections = await page
			.locator('main section')
			.evaluateAll((els) => els.map((el) => el.className));
		expect(sections).toEqual(['magazine-featured', 'magazine-series', 'magazine-latest']);
		const featuredWidth = (await featured.locator('img').boundingBox())!.width;
		const cardWidth = (await page.locator('.post-card img').first().boundingBox())!.width;
		expect(featuredWidth).toBeGreaterThan(cardWidth);
	});

	test('連載の棚: カバー画像、連載名、記事数、最新の回の進み具合を出し、目次へリンクする', async ({
		page,
	}) => {
		await page.goto(BLOG);
		const shelf = page.getByRole('region', { name: '連載' });
		const items = shelf.locator('li');
		await expect(items).toHaveCount(1);
		const item = items.first();
		await expect(item.locator('a')).toHaveAttribute('href', SERIES);
		await expect(item.locator('img')).toHaveAttribute('alt', 'テスト用の連載のカバー画像');
		await expect(item.locator('.series-name')).toHaveText('テスト連載');
		await expect(item.locator('.series-count')).toHaveText('全 3 回');
		// 最新の回(第 3 回)の status は done
		await expect(item.locator('.series-status')).toHaveText('完成');
	});

	test('新着のグリッド: 特集以外の記事を新しい順に、カバー画像、種類、タイトル、リード文、公開日つきで出す', async ({
		page,
	}) => {
		await page.goto(BLOG);
		const latest = page.getByRole('region', { name: '新着' });
		expect(await hrefs(page, '.magazine-latest .post-card a')).toEqual([
			'/blog/series-part-3/',
			'/blog/sponsored-review/',
			'/blog/series-part-2/',
			'/blog/series-part-1/',
			'/blog/lonely-column/',
		]);
		const card = latest.locator('.post-card').nth(1);
		await expect(card.locator('img')).toHaveAttribute('alt', 'レビューのカバー画像');
		await expect(card.locator('.badge').first()).toHaveText('レビュー');
		await expect(card.locator('.badge-pr')).toHaveText('PR');
		await expect(card.getByRole('heading', { level: 3 })).toHaveText('提供品のテストレビュー');
		await expect(card.locator('.post-card-lead')).toHaveText('提供を受けた品物のレビューです。');
		await expect(card.locator('time')).toHaveAttribute('datetime', '2026-11-15T00:00:00.000Z');
		for (const c of await latest.locator('.post-card').all()) {
			await expect(c.locator('img')).toHaveCount(1);
			await expect(c.locator('.badge').first()).toBeVisible();
			await expect(c.locator('.post-card-lead')).not.toBeEmpty();
			await expect(c.locator('time')).toHaveCount(1);
		}
		await expect(page.locator('.empty')).toHaveCount(0);
	});

	test('サイト内リンクが 404 にならない', async ({ page, request }) => {
		for (const path of [BLOG, SERIES, TAG_SOLAR]) {
			await page.goto(path);
			for (const href of await hrefs(page, 'main a[href^="/"]')) {
				const response = await request.get(href);
				expect(response.status(), `${path} → ${href}`).toBe(200);
			}
		}
	});
});

test.describe('連載の目次', () => {
	test('記事を第 1 回から順に並べる(公開日の順ではなく seriesOrder の順)', async ({ page }) => {
		await page.goto(SERIES);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('テスト連載');
		await expect(page.locator('.series-description')).toHaveText('E2E テスト用の連載です。');
		await expect(page.locator('.series-header img')).toHaveAttribute(
			'alt',
			'テスト用の連載のカバー画像',
		);
		const toc = page.getByRole('list', { name: '目次' });
		expect(await hrefs(page, '.series-toc a')).toEqual([
			'/blog/series-part-1/',
			'/blog/series-part-2/',
			'/blog/series-part-3/',
		]);
		await expect(toc.locator('.series-toc-number')).toHaveText(['第 1 回', '第 2 回', '第 3 回']);
	});

	test('記事の連載名から、連載の目次に移れる', async ({ page }) => {
		await page.goto('/blog/series-part-2/');
		await page.locator('.post-header .post-series a').click();
		await expect(page).toHaveURL(new RegExp(`${SERIES}$`));
	});
});

test.describe('タグの一覧', () => {
	test('タグの付いた記事を、新しい順に並べる', async ({ page }) => {
		const response = await page.goto(TAG_SOLAR);
		expect(response?.status()).toBe(200);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('#ソーラー');
		await expect(page.locator('.tag-count')).toHaveText('4 件の記事');
		expect(await hrefs(page, '.post-card a')).toEqual([
			'/blog/sponsored-review/',
			'/blog/series-part-2/',
			'/blog/tag-only-column/',
			'/blog/series-part-1/',
		]);
	});

	test('記事のタグから、タグの一覧に移れる', async ({ page }) => {
		await page.goto('/blog/series-part-2/');
		const tags = page.getByRole('list', { name: 'タグ' });
		expect(await hrefs(page, '.post-tags a')).toEqual([TAG_SOLAR, TAG_WIRING]);
		await tags.getByRole('link', { name: '#配線' }).click();
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('#配線');
		expect(await hrefs(page, '.post-card a')).toEqual(['/blog/series-part-2/']);
	});
});

test.describe('幅 375px の画面', () => {
	test.use({ viewport: { width: 375, height: 812 } });

	for (const path of [BLOG, SERIES, TAG_SOLAR, TAG_WIRING]) {
		test(`${path} に横スクロールが出ない`, async ({ page }) => {
			await page.goto(path);
			const { scrollWidth, clientWidth } = await page.evaluate(() => ({
				scrollWidth: document.documentElement.scrollWidth,
				clientWidth: document.documentElement.clientWidth,
			}));
			expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
		});
	}

	test('一覧の特集、連載の棚、新着を 1 列で並べる', async ({ page }) => {
		await page.goto(BLOG);
		for (const selector of ['.series-shelf > li', '.magazine-latest .post-card']) {
			const lefts = await page
				.locator(selector)
				.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
			expect(lefts.length, selector).toBeGreaterThan(0);
			// どのカードも左端がそろい、縦に積まれている
			expect(new Set(lefts).size, selector).toBe(1);
		}
		const featured = (await page.locator('.featured-thumb').boundingBox())!;
		const card = (await page.locator('.post-card-thumb').first().boundingBox())!;
		expect(Math.round(card.width)).toBe(Math.round(featured.width));
	});
});
