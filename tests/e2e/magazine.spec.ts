import { expect, type Page, test } from '@playwright/test';

// テスト用の記事(tests/fixtures/content/)でビルドしたサイトを使う(playwright.config.ts の article)。
// 新しい順: series-part-3, sponsored-review, series-part-2, tag-only-column(featured), series-part-1, lonely-column。
// そのあとに、連載の棚を確かめるための連載 11 個の記事(2026-09-25 より前)が続く
const MAGAZINE = '/magazine/';
const SERIES = '/magazine/series/fixture-series/';
const TAG_SOLAR = `/magazine/tags/${encodeURIComponent('ソーラー')}/`;
const TAG_WIRING = `/magazine/tags/${encodeURIComponent('配線')}/`;

async function hrefs(page: Page, selector: string) {
	return page
		.locator(selector)
		.evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));
}

test.describe('マガジンのトップ(表紙)', () => {
	test('先頭に、featured: true のうち最新の記事を、特集として大きく出す', async ({ page }) => {
		await page.goto(MAGAZINE);
		const featured = page.getByRole('region', { name: '特集' });
		// もっと新しい記事があっても、featured の記事を選ぶ
		await expect(featured.locator('a')).toHaveAttribute('href', '/magazine/tag-only-column/');
		await expect(featured.getByRole('heading', { level: 3 })).toHaveText('同じタグのテストコラム');
		await expect(featured.locator('img')).toHaveAttribute('alt', 'コラムのカバー画像');
		await expect(featured.locator('.badge').first()).toHaveText('コラム');
		await expect(featured.locator('time')).toHaveAttribute('datetime', '2026-11-05T00:00:00.000Z');

		// 特集は、連載の棚と新着より前にあり、新着のサムネイルより大きい
		const sections = await page
			.locator('main section')
			.evaluateAll((els) => els.map((el) => el.className));
		expect(sections).toEqual(['magazine-featured', 'magazine-series', 'magazine-latest']);
		const featuredWidth = (await featured.locator('img').boundingBox())!.width;
		const cardWidth = (await page.locator('.post-card img').first().boundingBox())!.width;
		expect(featuredWidth).toBeGreaterThan(cardWidth);
	});

	test('連載の棚: バナー画像、記事数、最新の回の進み具合を出し(連載名は文字で出さない)、目次へリンクする', async ({
		page,
	}) => {
		await page.goto(MAGAZINE);
		const shelf = page.getByRole('region', { name: '連載' });
		const items = shelf.locator('li');
		await expect(items).toHaveCount(12);
		const item = items.first();
		await expect(item.locator('a')).toHaveAttribute('href', SERIES);
		await expect(item.locator('img')).toHaveAttribute('alt', '「テスト連載」と書かれたバナー画像');
		// 連載名は文字では出さず、バナー画像の代替テキストがリンクの名前になる
		await expect(item.locator('.series-name')).toHaveCount(0);
		await expect(
			shelf.getByRole('link', { name: '「テスト連載」と書かれたバナー画像' }),
		).toHaveAttribute('href', SERIES);
		await expect(item.locator('.series-count')).toHaveText('全 3 回');
		// 最新の回(第 3 回)の status は done
		await expect(item.locator('.series-status')).toHaveText('完成');

		// 進み具合は、最新の回の status。レビューの連載のように status がなければ出さない
		const byHref = (id: string) => shelf.locator(`li:has(a[href="/magazine/series/${id}/"])`);
		await expect(byHref('balcony-garden').locator('.series-status')).toHaveText('計画中');
		await expect(byHref('off-grid-cabin').locator('.series-count')).toHaveText('全 5 回');
		await expect(byHref('off-grid-cabin').locator('.series-status')).toHaveText('進行中');
		await expect(byHref('lens-review').locator('.series-status')).toHaveCount(0);
		for (const li of await items.all()) {
			await expect(li.locator('img')).toHaveCount(1);
			await expect(li.locator('img')).toHaveAttribute('alt', /連載/);
			await expect(li.locator('.series-count')).toHaveText(/^全 \d+ 回$/);
		}
	});

	test('連載の棚は、いちばん新しく公開された回が新しい連載から並べる', async ({ page }) => {
		await page.goto(MAGAZINE);
		expect(await hrefs(page, '.series-shelf a')).toEqual(
			[
				'fixture-series', // 2026-11-20
				'bicycle-restore', // 2026-09-25
				'off-grid-cabin', // 2026-09-20
				'handwired-keyboard', // 2026-09-10
				'balcony-garden', // 2026-09-01
				'lens-review', // 2026-08-25
				'smart-home-wiring', // 2026-08-05
				'tool-essays', // 2026-07-15
				'coffee-tools', // 2026-03-20
				'very-long-series', // 2026-02-15
				'home-server', // 2026-01-15
				'printed-parts', // 2025-09-15
			].map((id) => `/magazine/series/${id}/`),
		);
	});

	test('連載の棚は 8 件まで出し、残りは「ほかの連載を見る」に折りたたむ', async ({ page }) => {
		await page.goto(MAGAZINE);
		const visible = page.locator('.magazine-series > .series-shelf > li');
		await expect(visible).toHaveCount(8);
		for (const li of await visible.all()) await expect(li).toBeVisible();

		const more = page.locator('.magazine-series > details.series-more');
		await expect(more.locator('summary')).toHaveText('ほかの連載を見る(4 件)');
		const hidden = more.locator('.series-shelf > li');
		await expect(hidden).toHaveCount(4);
		// 折りたたんでいるあいだは見えず、開くと見える
		for (const li of await hidden.all()) await expect(li).toBeHidden();
		await more.locator('summary').click();
		for (const li of await hidden.all()) await expect(li).toBeVisible();
	});

	test('広い画面では、連載の棚を 4 列 × 2 段に並べる', async ({ page }) => {
		await page.goto(MAGAZINE);
		expect(await shelfGrid(page)).toEqual({ columns: 4, rows: 2 });
	});

	test('新着のリスト: 特集以外の記事を新しい順に、カバー画像、種類、タイトル、リード文、公開日つきで出す', async ({
		page,
	}) => {
		await page.goto(MAGAZINE);
		const latest = page.getByRole('region', { name: '新着' });
		const latestHrefs = await hrefs(page, '.magazine-latest .post-card a');
		// テスト用の記事 36 本のうち、特集の 1 本を除く
		expect(latestHrefs).toHaveLength(35);
		expect(latestHrefs.slice(0, 5)).toEqual([
			'/magazine/series-part-3/',
			'/magazine/sponsored-review/',
			'/magazine/series-part-2/',
			'/magazine/series-part-1/',
			'/magazine/lonely-column/',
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

	test('「マガジン」の見出し(h1)は、画面に出さず、読み上げ用にだけ残す', async ({ page }) => {
		await page.goto(MAGAZINE);
		const h1 = page.getByRole('heading', { level: 1 });
		await expect(h1).toHaveText('マガジン');
		const box = (await h1.boundingBox())!;
		expect(box.width * box.height).toBeLessThanOrEqual(1);
		await expect(page).toHaveTitle('マガジン | ホシノソフトウェア');
	});

	test('前の URL(/blog/)を開くと、マガジンのトップに移る', async ({ page }) => {
		await page.goto('/blog/');
		await expect(page).toHaveURL(/\/magazine\/$/);
	});

	test('画像の角は、ごく小さな丸み(2px)にする', async ({ page }) => {
		await page.goto(MAGAZINE);
		for (const selector of ['.featured-thumb', '.series-cover', '.post-card-thumb']) {
			await expect(page.locator(selector).first(), selector).toHaveCSS('border-radius', '2px');
		}
		await page.goto(SERIES);
		await expect(page.locator('.series-header-cover')).toHaveCSS('border-radius', '2px');
		await expect(page.locator('.series-toc-thumb').first()).toHaveCSS('border-radius', '2px');
	});

	test('サイト内リンクが 404 にならない', async ({ page, request }) => {
		for (const path of [MAGAZINE, SERIES, TAG_SOLAR]) {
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
			'「テスト連載」と書かれたバナー画像',
		);
		const toc = page.getByRole('list', { name: '目次' });
		expect(await hrefs(page, '.series-toc a')).toEqual([
			'/magazine/series-part-1/',
			'/magazine/series-part-2/',
			'/magazine/series-part-3/',
		]);
		await expect(toc.locator('.series-toc-number')).toHaveText(['第 1 回', '第 2 回', '第 3 回']);
	});

	test('記事の連載名から、連載の目次に移れる', async ({ page }) => {
		await page.goto('/magazine/series-part-2/');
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
			'/magazine/sponsored-review/',
			'/magazine/series-part-2/',
			'/magazine/tag-only-column/',
			'/magazine/series-part-1/',
		]);
	});

	test('記事のタグから、タグの一覧に移れる', async ({ page }) => {
		await page.goto('/magazine/series-part-2/');
		const tags = page.getByRole('list', { name: 'タグ' });
		expect(await hrefs(page, '.post-tags a')).toEqual([TAG_SOLAR, TAG_WIRING]);
		await tags.getByRole('link', { name: '#配線' }).click();
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('#配線');
		expect(await hrefs(page, '.post-card a')).toEqual(['/magazine/series-part-2/']);
	});
});

test.describe('幅 375px の画面', () => {
	test.use({ viewport: { width: 375, height: 812 } });

	for (const path of [MAGAZINE, SERIES, TAG_SOLAR, TAG_WIRING]) {
		test(`${path} に横スクロールが出ない`, async ({ page }) => {
			await page.goto(path);
			const { scrollWidth, clientWidth } = await page.evaluate(() => ({
				scrollWidth: document.documentElement.scrollWidth,
				clientWidth: document.documentElement.clientWidth,
			}));
			expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
		});
	}

	test('新着を 1 列で並べ、左にサムネイル、右にタイトルを置く', async ({ page }) => {
		await page.goto(MAGAZINE);
		await expectListLayout(page, ['.magazine-latest .post-card']);
	});

	test('連載の棚は、2 列 × 4 段に並べる', async ({ page }) => {
		await page.goto(MAGAZINE);
		expect(await shelfGrid(page)).toEqual({ columns: 2, rows: 4 });
	});

	test('新着のタイトルとリード文は 2 行までにし、はみ出す分は「…」で切る', async ({ page }) => {
		await page.goto(MAGAZINE);
		await expectClampedToLines(page, '.magazine-latest .post-card-title', 2);
		await expectClampedToLines(page, '.magazine-latest .post-card-lead', 2);
		// 長いタイトルとリード文の第 2 回は、幅の狭い画面では 2 行に収まらず、切られている
		const longCard = page.locator('.post-card:has(a[href="/magazine/series-part-2/"])');
		for (const selector of ['.post-card-title', '.post-card-lead']) {
			const cut = await longCard
				.locator(selector)
				.evaluate((el) => el.scrollHeight > el.clientHeight + 1);
			expect(cut, selector).toBe(true);
		}
	});

	test('連載の目次とタグの一覧のタイトルも 2 行までにする', async ({ page }) => {
		await page.goto(SERIES);
		await expectClampedToLines(page, '.series-toc-title', 2);
		await page.goto(TAG_SOLAR);
		await expectClampedToLines(page, '.post-card-title', 2);
		await expectClampedToLines(page, '.post-card-lead', 2);
	});
});

test.describe('新着のリスト(広い画面)', () => {
	test('広い画面でも 1 列で、左にサムネイル、右にタイトルを置く', async ({ page }) => {
		await page.goto(MAGAZINE);
		await expectListLayout(page, ['.magazine-latest .post-card']);
	});

	test('広い画面では、新着のタイトルとリード文を 1 行までにし、はみ出す分は「…」で切る', async ({
		page,
	}) => {
		await page.goto(MAGAZINE);
		await expectClampedToLines(page, '.magazine-latest .post-card-title', 1);
		await expectClampedToLines(page, '.magazine-latest .post-card-lead', 1);
		const longCard = page.locator('.post-card:has(a[href="/magazine/series-part-2/"])');
		for (const selector of ['.post-card-title', '.post-card-lead']) {
			const cut = await longCard
				.locator(selector)
				.evaluate((el) => el.scrollHeight > el.clientHeight + 1);
			expect(cut, selector).toBe(true);
		}
	});

	test('広い画面では、連載の目次とタグの一覧のタイトルも 1 行までにする', async ({ page }) => {
		await page.goto(SERIES);
		await expectClampedToLines(page, '.series-toc-title', 1);
		await page.goto(TAG_SOLAR);
		await expectClampedToLines(page, '.post-card-title', 1);
		await expectClampedToLines(page, '.post-card-lead', 1);
	});

	test('記事と記事の間を空けすぎない', async ({ page }) => {
		await page.goto(MAGAZINE);
		const cards = page.locator('.magazine-latest .post-card');
		const first = (await cards.nth(0).boundingBox())!;
		const second = (await cards.nth(1).boundingBox())!;
		// 行どうしは境界線で区切り、間に余白を足さない
		expect(Math.abs(second.y - (first.y + first.height))).toBeLessThanOrEqual(1);
	});
});

/** 指定した要素が 1 列に並び、新着の行では、サムネイルがタイトルの左にあることを確かめる */
async function expectListLayout(page: Page, selectors: string[]) {
	for (const selector of selectors) {
		const lefts = await page
			.locator(selector)
			.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
		expect(lefts.length, selector).toBeGreaterThan(0);
		// どの行も左端がそろい、縦に積まれている
		expect(new Set(lefts).size, selector).toBe(1);
	}
	for (const card of await page.locator('.magazine-latest .post-card').all()) {
		const thumb = (await card.locator('.post-card-thumb').boundingBox())!;
		const title = (await card.locator('.post-card-title').boundingBox())!;
		expect(thumb.x + thumb.width).toBeLessThanOrEqual(title.x);
		// サムネイルとタイトルは同じ行の高さにある
		expect(title.y).toBeLessThan(thumb.y + thumb.height);
	}
}

/** 折りたたまずに出している連載の棚が、何列・何段に並んでいるか */
async function shelfGrid(page: Page) {
	const boxes = await page.locator('.magazine-series > .series-shelf > li').evaluateAll((els) =>
		els.map((el) => {
			const { left, top } = el.getBoundingClientRect();
			return { left: Math.round(left), top: Math.round(top) };
		}),
	);
	return {
		columns: new Set(boxes.map((b) => b.left)).size,
		rows: new Set(boxes.map((b) => b.top)).size,
	};
}

/** どの要素も lines 行以内に収まり、lines 行で切る指定(line-clamp)が効いていることを確かめる */
async function expectClampedToLines(page: Page, selector: string, lines: number) {
	const items = await page.locator(selector).evaluateAll((els) =>
		els.map((el) => {
			const style = getComputedStyle(el);
			return {
				height: el.getBoundingClientRect().height,
				lineHeight: parseFloat(style.lineHeight),
				clamp: style.webkitLineClamp,
			};
		}),
	);
	expect(items.length, selector).toBeGreaterThan(0);
	for (const { height, lineHeight, clamp } of items) {
		expect(clamp, selector).toBe(String(lines));
		expect(height, selector).toBeLessThanOrEqual(lineHeight * lines + 1);
	}
}
