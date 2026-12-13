import { expect, type Page, test } from '@playwright/test';

// テスト用の記事(tests/fixtures/content/)でビルドしたサイトを使う(playwright.config.ts の article)。
// 新しい順: series-part-3, sponsored-review, series-part-2, tag-only-column, series-part-1, lonely-column(recommended)。
// そのあとに、連載の棚を確かめるための連載 11 個の記事(2026-09-25 より前)が続く。
// そのうち home-server-1 と printed-parts-1 は recommended
// マガジンはサイトのトップ(/)に置く
const MAGAZINE = '/';
const SERIES = '/magazine/series/fixture-series/';
const TAG_SOLAR = '/magazine/tags/solar/';
const TAG_WIRING = '/magazine/tags/wiring/';
/** 連載の一覧ページ */
const SERIES_LIST = '/magazine/series/';
/** 連載の並び順(いちばん新しく公開された回が新しい順) */
const ALL_SERIES = [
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
];

async function hrefs(page: Page, selector: string) {
	return page
		.locator(selector)
		.evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));
}

test.describe('トップ(マガジン)', () => {
	test('先頭に「新着」「ピックアップ」のタブを置き、はじめは新着を開いておく', async ({ page }) => {
		await page.goto(MAGAZINE);
		const tabs = page.getByRole('tablist', { name: '記事の一覧' }).getByRole('tab');
		// 特集は、今は使わないので、タブを出さない
		await expect(tabs).toHaveText(['新着', 'ピックアップ']);
		await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
		await expect(page.getByRole('tabpanel')).toHaveCount(1);
		await expect(page.locator('#panel-latest')).toBeVisible();
		await expect(page.locator('#panel-pickup')).toBeHidden();
		await expect(page.locator('#panel-featured')).toHaveCount(0);

		// タブは連載の棚より前にある
		const order = await page
			.locator('main .magazine-tabs, main .magazine-series')
			.evaluateAll((els) => els.map((el) => el.className));
		expect(order).toEqual(['magazine-tabs', 'magazine-series']);
	});

	test('新着タブ: 新しい順に 10 件を、サムネイル、種類、タイトル、リード文、公開日つきで出す', async ({
		page,
	}) => {
		await openTab(page, '新着');
		const latest = page.locator('#panel-latest');
		await expect(latest).toBeVisible();
		await expect(page.locator('#panel-pickup')).toBeHidden();
		const latestHrefs = await hrefs(page, '#panel-latest .post-card a');
		expect(latestHrefs).toHaveLength(10);
		expect(latestHrefs.slice(0, 6)).toEqual([
			'/magazine/series-part-3/',
			'/magazine/sponsored-review/',
			'/magazine/series-part-2/',
			'/magazine/tag-only-column/',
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

	test('新着タブ: 新しい 10 件の下に、2 ページ目への「もっと見る」を置く', async ({ page }) => {
		await openTab(page, '新着');
		await expect(page.locator('#panel-latest > .post-list > .post-card')).toHaveCount(10);
		const more = page.locator('#panel-latest .more-link a');
		await expect(more).toHaveText('もっと見る →');
		await expect(more).toHaveAttribute('href', '/magazine/page/2/');
		// 連載の棚は、新着の 10 件のすぐ下にある(全部の記事の下ではない)
		const moreBox = (await more.boundingBox())!;
		const shelfBox = (await page.locator('.magazine-series').boundingBox())!;
		expect(shelfBox.y - (moreBox.y + moreBox.height)).toBeLessThan(80);
		// トップの HTML には、11 件目からの記事を入れない
		await expect(page.locator('#panel-latest .post-card')).toHaveCount(10);
		await more.click();
		await expect(page).toHaveURL(/\/magazine\/page\/2\/$/);
	});

	test('ピックアップのタブには、「もっと見る」を置かない(件数を絞らない)', async ({ page }) => {
		await openTab(page, 'ピックアップ');
		await expect(page.locator('#panel-pickup .more-link')).toHaveCount(0);
	});

	test('ピックアップタブ: recommended: true の記事を、新しい順に並べる', async ({ page }) => {
		await openTab(page, 'ピックアップ');
		await expect(page.locator('#panel-pickup')).toBeVisible();
		expect(await hrefs(page, '#panel-pickup .post-card a')).toEqual([
			'/magazine/lonely-column/',
			'/magazine/home-server-1/',
			'/magazine/printed-parts-1/',
		]);
	});

	test('タブは ← → Home End のキーでも切り替えられる', async ({ page }) => {
		await page.goto(MAGAZINE);
		const tab = (name: string) => page.getByRole('tab', { name });
		await tab('新着').focus();
		await page.keyboard.press('ArrowRight');
		await expect(tab('ピックアップ')).toBeFocused();
		await expect(tab('ピックアップ')).toHaveAttribute('aria-selected', 'true');
		await expect(page.locator('#panel-pickup')).toBeVisible();
		await expect(page.locator('#panel-latest')).toBeHidden();
		// 選んでいないタブは Tab キーで止まらない
		await expect(tab('新着')).toHaveAttribute('tabindex', '-1');
		// 端からは反対の端に回る
		await page.keyboard.press('ArrowRight');
		await expect(tab('新着')).toHaveAttribute('aria-selected', 'true');
		await page.keyboard.press('End');
		await expect(tab('ピックアップ')).toHaveAttribute('aria-selected', 'true');
		await page.keyboard.press('Home');
		await expect(tab('新着')).toHaveAttribute('aria-selected', 'true');
		await page.keyboard.press('ArrowLeft');
		await expect(tab('ピックアップ')).toHaveAttribute('aria-selected', 'true');
	});

	test('JavaScript が動かないときは、タブを隠し、すべての欄を見出しつきで並べる', async ({
		browser,
	}) => {
		const context = await browser.newContext({ javaScriptEnabled: false });
		const page = await context.newPage();
		await page.goto(MAGAZINE);
		await expect(page.getByRole('tablist')).toBeHidden();
		for (const [id, label] of [
			['latest', '新着'],
			['pickup', 'ピックアップ'],
		]) {
			await expect(page.locator(`#panel-${id}`)).toBeVisible();
			await expect(page.locator(`#panel-${id} > h2`)).toHaveText(label);
			await expect(page.locator(`#panel-${id} > h2`)).toBeVisible();
		}
		await context.close();
	});

	test('連載の棚: バナー画像、記事数、最新の回の進み具合を出し(連載名は文字で出さない)、目次へリンクする', async ({
		page,
	}) => {
		await page.goto(MAGAZINE);
		const shelf = page.getByRole('region', { name: '連載' });
		const items = shelf.locator('li');
		await expect(items).toHaveCount(8);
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

	test('連載の棚は、いちばん新しく公開された回が新しい連載から 8 件を並べる', async ({ page }) => {
		await page.goto(MAGAZINE);
		expect(await hrefs(page, '.series-shelf a')).toEqual(
			ALL_SERIES.slice(0, 8).map((id) => `/magazine/series/${id}/`),
		);
	});

	test('連載が 8 件より多いときは、連載の一覧ページへの「ほかの連載を見る」を置く(件数は出さない)', async ({
		page,
	}) => {
		await page.goto(MAGAZINE);
		const more = page.locator('.magazine-series .more-link a');
		await expect(more).toHaveText('ほかの連載を見る →');
		await expect(more).toHaveAttribute('href', '/magazine/series/');
		await expect(page.locator('.magazine-series details')).toHaveCount(0);
		await expect(page.locator('.magazine-series')).not.toContainText('件');
		await more.click();
		await expect(page).toHaveURL(/\/magazine\/series\/$/);
	});

	test('広い画面では、連載の棚を 4 列 × 2 段に並べる', async ({ page }) => {
		await page.goto(MAGAZINE);
		expect(await shelfGrid(page)).toEqual({ columns: 4, rows: 2 });
	});

	test('h1(サイト名)は、画面に出さず、読み上げ用にだけ残す', async ({ page }) => {
		await page.goto(MAGAZINE);
		const h1 = page.getByRole('heading', { level: 1 });
		await expect(h1).toHaveText('ホシノソフトウェア');
		const box = (await h1.boundingBox())!;
		expect(box.width * box.height).toBeLessThanOrEqual(1);
		await expect(page).toHaveTitle('ホシノソフトウェア');
	});

	for (const oldPath of ['/blog/', '/magazine/']) {
		test(`前の一覧の URL(${oldPath})を開くと、トップに移る`, async ({ page, baseURL }) => {
			await page.goto(oldPath);
			await expect(page).toHaveURL(new URL('/', baseURL).href);
		});
	}

	test('画像の角は、ごく小さな丸み(2px)にする', async ({ page }) => {
		await page.goto(MAGAZINE);
		for (const selector of ['.series-cover', '.post-card-thumb']) {
			await expect(page.locator(selector).first(), selector).toHaveCSS('border-radius', '2px');
		}
		await page.goto(SERIES);
		await expect(page.locator('.series-header-cover')).toHaveCSS('border-radius', '2px');
		await expect(page.locator('.series-toc-thumb').first()).toHaveCSS('border-radius', '2px');
	});

	test('サイト内リンクが 404 にならない', async ({ page, request }) => {
		for (const path of [MAGAZINE, SERIES, TAG_SOLAR, SERIES_LIST]) {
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

	test('URL はタグの ID にし、ページのタイトルには tags.json の表示名を出す', async ({ page }) => {
		await page.goto(TAG_SOLAR);
		await expect(page).toHaveTitle(/^#ソーラー の記事 \|/);
	});

	test('記事の付いていないタグのページは作らない', async ({ request }) => {
		const response = await request.get('/magazine/tags/unused/');
		expect(response.status()).toBe(404);
	});

	test('RSS の category には、タグの表示名を出す', async ({ request }) => {
		const xml = await (await request.get('/rss.xml')).text();
		expect(xml).toContain('<category>ソーラー</category>');
		expect(xml).not.toContain('<category>solar</category>');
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
		await openTab(page, '新着');
		await expectListLayout(page, ['#panel-latest > .post-list > .post-card']);
	});

	test('記事のリストは、画像とテキストの幅をおよそ 1:3 にし、文字を小さめにする', async ({
		page,
	}) => {
		await openTab(page, '新着');
		for (const card of (await page.locator('#panel-latest .post-card').all()).slice(0, 5)) {
			const thumb = (await card.locator('.post-card-thumb').boundingBox())!;
			const body = (await card.locator('.post-card-body').boundingBox())!;
			const ratio = body.width / thumb.width;
			expect(ratio).toBeGreaterThan(2.7);
			expect(ratio).toBeLessThan(3.3);
		}
		const title = page.locator('#panel-latest .post-card-title').first();
		await expect(title).toHaveCSS('font-size', '14px');
		await expect(page.locator('#panel-latest .post-card-lead').first()).toHaveCSS(
			'font-size',
			'13px',
		);
	});

	test('連載の棚は、2 列 × 4 段に並べる', async ({ page }) => {
		await page.goto(MAGAZINE);
		expect(await shelfGrid(page)).toEqual({ columns: 2, rows: 4 });
	});

	test('新着のタイトルとリード文は 2 行までにし、はみ出す分は「…」で切る', async ({ page }) => {
		await openTab(page, '新着');
		await expectClampedToLines(page, '#panel-latest .post-card-title', 2);
		await expectClampedToLines(page, '#panel-latest .post-card-lead', 2);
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
		await openTab(page, '新着');
		await expectListLayout(page, ['#panel-latest > .post-list > .post-card']);
	});

	test('広い画面では、新着のタイトルとリード文を 1 行までにし、はみ出す分は「…」で切る', async ({
		page,
	}) => {
		await openTab(page, '新着');
		await expectClampedToLines(page, '#panel-latest .post-card-title', 1);
		await expectClampedToLines(page, '#panel-latest .post-card-lead', 1);
		// 長いタイトル(第 2 回、トップ)と、長いリード文(とても長い名前の連載の第 2 回、3 ページ目)は、
		// 1 行に収まらず、切られている
		for (const [path, postId, selector] of [
			[MAGAZINE, 'series-part-2', '.post-card-title'],
			['/magazine/page/3/', 'very-long-series-2', '.post-card-lead'],
		]) {
			if (path !== MAGAZINE) await page.goto(path);
			const cut = await page
				.locator(`.post-list .post-card:has(a[href="/magazine/${postId}/"]) ${selector}`)
				.evaluate((el) => el.scrollHeight > el.clientHeight + 1);
			expect(cut, `${postId} ${selector}`).toBe(true);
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
		await openTab(page, '新着');
		const cards = page.locator('#panel-latest .post-card');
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
	for (const card of await page.locator('#panel-latest > .post-list > .post-card').all()) {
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

/** トップ(マガジン)を開き、名前のタブを選ぶ */
async function openTab(page: Page, name: string) {
	await page.goto(MAGAZINE);
	await page.getByRole('tab', { name }).click();
	await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
}

test.describe('新着のページ送り(2 ページ目から)', () => {
	// テスト用の記事は 36 本なので、トップ(1〜10 件目)、2 ページ目(11〜20)、3 ページ目(21〜30)、4 ページ目(31〜36)
	test('2 ページ目: 11〜20 件目を新しい順に出し、前へ(トップ)、番号、次へを置く', async ({
		page,
	}) => {
		const response = await page.goto('/magazine/page/2/');
		expect(response?.status()).toBe(200);
		// 何ページ目かはページ送りで分かるので、見出しは画面に出さず(読み上げ用だけ)、件数も出さない
		const h1 = page.getByRole('heading', { level: 1 });
		await expect(h1).toHaveText('新着の記事(2 ページ目)');
		const h1Box = (await h1.boundingBox())!;
		expect(h1Box.width * h1Box.height).toBeLessThanOrEqual(1);
		const shown = (await page.locator('main > :not(.visually-hidden)').allTextContents()).join('');
		expect(shown).not.toContain('ページ目');
		expect(shown).not.toContain('件目');
		await expect(page).toHaveTitle('新着の記事(2 ページ目) | ホシノソフトウェア');
		const posts = await hrefs(page, '.post-list .post-card a');
		expect(posts).toHaveLength(10);
		expect(posts[0]).toBe('/magazine/lens-review-3/');

		const nav = page.getByRole('navigation', { name: '新着のページ' });
		await expect(nav.locator('a[rel="prev"]')).toHaveAttribute('href', '/');
		await expect(nav.locator('a[rel="next"]')).toHaveAttribute('href', '/magazine/page/3/');
		await expect(nav.locator('[aria-current="page"]')).toHaveText('2');
		expect(await hrefs(page, '.pagination-pages a')).toEqual([
			'/',
			'/magazine/page/3/',
			'/magazine/page/4/',
		]);
	});

	test('最後のページ: 残りの記事だけを出し、次へを置かない', async ({ page }) => {
		await page.goto('/magazine/page/4/');
		const posts = await hrefs(page, '.post-list .post-card a');
		expect(posts).toHaveLength(6);
		expect(posts.at(-1)).toBe('/magazine/printed-parts-1/');
		const nav = page.getByRole('navigation', { name: '新着のページ' });
		await expect(nav.locator('a[rel="next"]')).toHaveCount(0);
		await expect(nav.locator('a[rel="prev"]')).toHaveAttribute('href', '/magazine/page/3/');
	});

	test('トップと 2 ページ目からを合わせると、すべての記事が 1 回ずつ、新しい順に並ぶ', async ({
		page,
	}) => {
		const all: string[] = [];
		await page.goto(MAGAZINE);
		all.push(...(await hrefs(page, '#panel-latest .post-card a')));
		for (const n of [2, 3, 4]) {
			await page.goto(`/magazine/page/${n}/`);
			all.push(...(await hrefs(page, '.post-list .post-card a')));
		}
		expect(all).toHaveLength(36);
		expect(new Set(all).size).toBe(36);
	});

	test('1 ページ目(トップと同じ)と、記事のない番号のページは作らない', async ({ request }) => {
		for (const path of ['/magazine/page/1/', '/magazine/page/5/']) {
			const response = await request.get(path);
			expect(response.status(), path).toBe(404);
		}
	});

	test('幅 375px の画面でも、横スクロールが出ない', async ({ page }) => {
		await page.setViewportSize({ width: 375, height: 812 });
		await page.goto('/magazine/page/2/');
		const { scrollWidth, clientWidth } = await page.evaluate(() => ({
			scrollWidth: document.documentElement.scrollWidth,
			clientWidth: document.documentElement.clientWidth,
		}));
		expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
	});
});

test.describe('連載の一覧ページ', () => {
	/** ジャンルの見出しと、その下の連載(ジャンルの順、ジャンルの中は新しく公開された回がある順) */
	const GENRES = [
		['インターネット', ['fixture-series']],
		['PC', ['handwired-keyboard', 'home-server', 'printed-parts']],
		['ネットワーク', ['smart-home-wiring']],
		['オフグリッド', ['off-grid-cabin', 'balcony-garden']],
		['コラム', ['bicycle-restore', 'tool-essays', 'very-long-series']],
		['PR', ['coffee-tools']],
		['レビュー', ['lens-review']],
	] as const;

	test('連載をジャンルごとに分け、ジャンルの見出しの下に並べる', async ({ page }) => {
		const response = await page.goto(SERIES_LIST);
		expect(response?.status()).toBe(200);
		await expect(page).toHaveTitle('連載の一覧 | ホシノソフトウェア');
		await expect(page.locator('.series-genre > h2')).toHaveText(GENRES.map(([label]) => label));
		for (const [label, ids] of GENRES) {
			const section = page.getByRole('region', { name: label });
			const links = await section
				.locator('.series-card a')
				.evaluateAll((els) => els.map((el) => el.getAttribute('href')));
			expect(links, label).toEqual(ids.map((id) => `/magazine/series/${id}/`));
		}
		// すべての連載が、どこかのジャンルに 1 回ずつ出る
		expect(await page.locator('.series-card').count()).toBe(ALL_SERIES.length);
	});

	test('連載はタイルではなく、記事と同じリスト(左にバナー、右に連載名・説明・記事数・進み具合)で並べる', async ({
		page,
	}) => {
		await page.goto(SERIES_LIST);
		const card = page.locator(`.series-card:has(a[href="${SERIES}"])`);
		await expect(card.locator('img')).toHaveAttribute('alt', '「テスト連載」と書かれたバナー画像');
		await expect(card.getByRole('heading', { level: 3 })).toHaveText('テスト連載');
		await expect(card.locator('.post-card-lead')).toHaveText('E2E テスト用の連載です。');
		await expect(card.locator('.series-count')).toHaveText('全 3 回');
		await expect(card.locator('.series-status')).toHaveText('完成');
		await expect(
			page.locator('.series-card:has(a[href="/magazine/series/lens-review/"]) .series-status'),
		).toHaveCount(0);
		await expect(page.locator('.series-shelf')).toHaveCount(0);

		for (const width of [1280, 375]) {
			await page.setViewportSize({ width, height: 900 });
			const lefts = await page
				.locator('.series-card')
				.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
			// どの行も左端がそろい、1 列に縦に積まれている
			expect(new Set(lefts).size, `${width}px`).toBe(1);
			for (const c of await page.locator('.series-card').all()) {
				const thumb = (await c.locator('.post-card-thumb').boundingBox())!;
				const title = (await c.locator('.post-card-title').boundingBox())!;
				expect(thumb.x + thumb.width).toBeLessThanOrEqual(title.x);
				expect(title.y).toBeLessThan(thumb.y + thumb.height);
			}
		}
		const { scrollWidth, clientWidth } = await page.evaluate(() => ({
			scrollWidth: document.documentElement.scrollWidth,
			clientWidth: document.documentElement.clientWidth,
		}));
		expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
	});

	test('ページには分けず、連載の数や何ページ目かは出さない', async ({ page }) => {
		await page.goto(SERIES_LIST);
		const h1 = page.getByRole('heading', { level: 1 });
		await expect(h1).toHaveText('連載の一覧');
		const box = (await h1.boundingBox())!;
		expect(box.width * box.height).toBeLessThanOrEqual(1);
		await expect(page.locator('.pagination')).toHaveCount(0);
		await expect(page.locator('main')).not.toContainText(/\d+ ?件|ページ目/);
		const second = await page.request.get('/magazine/series/page/2/');
		expect(second.status()).toBe(404);
	});

	test('連載の目次ページから、連載の一覧に戻れる', async ({ page }) => {
		await page.goto(SERIES);
		await expect(page.locator('.back-link a')).toHaveText('← 連載の一覧へ');
		await expect(page.locator('.back-link a')).toHaveAttribute('href', SERIES_LIST);
	});
});
