import { expect, type Page, test } from '@playwright/test';

// テスト用の記事(tests/fixtures/content/)でビルドしたサイトを使う(playwright.config.ts の article)
const SERIES_1 = '/magazine/series-part-1/';
const SERIES_2 = '/magazine/series-part-2/';
const SERIES_3 = '/magazine/series-part-3/';
const SPONSORED = '/magazine/sponsored-review/';
const LONELY = '/magazine/lonely-column/';

const ALL_POSTS = [SERIES_1, SERIES_2, SERIES_3, SPONSORED, '/magazine/tag-only-column/', LONELY];

async function meta(page: Page, property: string) {
	return page.locator(`meta[property="${property}"]`).getAttribute('content');
}

async function hrefs(page: Page, selector: string) {
	return page
		.locator(selector)
		.evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));
}

test.describe('記事の先頭', () => {
	test('カバー画像、種類のラベル、タイトル、公開日と更新日、リード文、タグを表示する', async ({
		page,
	}) => {
		await page.goto(SERIES_2);
		const header = page.locator('article > header.post-header');

		// カバー画像が先頭にある
		const hero = header.locator('img.post-hero');
		await expect(hero).toBeVisible();
		await expect(hero).toHaveAttribute('alt', '第 2 回のカバー画像');
		expect(
			await header.evaluate((el) => el.firstElementChild?.classList.contains('post-hero')),
		).toBe(true);

		await expect(header.locator('.badge').first()).toHaveText('制作記');
		await expect(header.getByRole('heading', { level: 1 })).toContainText('テスト連載の第 2 回');

		const dates = header.locator('.post-dates time');
		await expect(dates).toHaveCount(2);
		await expect(dates.nth(0)).toHaveAttribute('datetime', '2026-11-10T00:00:00.000Z');
		await expect(dates.nth(1)).toHaveAttribute('datetime', '2026-11-12T00:00:00.000Z');
		await expect(header.locator('.post-dates')).toContainText('公開日');
		await expect(header.locator('.post-dates')).toContainText('更新日');

		await expect(header.locator('.post-lead')).toHaveText(
			'連載の 2 回目です。更新日があり、幅の狭い画面で崩れやすい要素を含みます。',
		);
		await expect(header.getByRole('list', { name: 'タグ' }).locator('li')).toHaveText([
			'#ソーラー',
			'#配線',
		]);
	});

	test('更新日のない記事には、公開日だけを表示する', async ({ page }) => {
		await page.goto(SERIES_1);
		const dates = page.locator('.post-dates');
		await expect(dates.locator('time')).toHaveCount(1);
		await expect(dates).not.toContainText('更新日');
	});

	test('種類のラベルは、記事の種類ごとの名前にする', async ({ page }) => {
		await page.goto(SPONSORED);
		await expect(page.locator('.post-header .badge').first()).toHaveText('レビュー');
		await page.goto(LONELY);
		await expect(page.locator('.post-header .badge').first()).toHaveText('コラム');
	});
});

test.describe('連載', () => {
	test('連載名と「第 N 回」を表示する', async ({ page }) => {
		await page.goto(SERIES_2);
		await expect(page.locator('.post-header .post-series')).toHaveText('連載「テスト連載」第 2 回');
	});

	test('途中の回には、前の回と次の回へのリンクがある', async ({ page }) => {
		await page.goto(SERIES_2);
		const nav = page.getByRole('navigation', { name: '連載「テスト連載」' });
		await expect(nav.locator('a[rel="prev"]')).toHaveAttribute('href', SERIES_1);
		await expect(nav.locator('a[rel="prev"]')).toContainText('前の回');
		await expect(nav.locator('a[rel="next"]')).toHaveAttribute('href', SERIES_3);
		await expect(nav.locator('a[rel="next"]')).toContainText('次の回');
	});

	test('最初の回には次の回だけ、最後の回には前の回だけがある', async ({ page }) => {
		await page.goto(SERIES_1);
		expect(await hrefs(page, '.series-nav a')).toEqual([SERIES_2]);
		await page.goto(SERIES_3);
		expect(await hrefs(page, '.series-nav a')).toEqual([SERIES_2]);
	});

	test('連載でない記事には、連載名も前後のリンクも出さない', async ({ page }) => {
		await page.goto(LONELY);
		await expect(page.locator('.post-series')).toHaveCount(0);
		await expect(page.locator('.series-nav')).toHaveCount(0);
	});
});

test.describe('制作記の進み具合', () => {
	for (const [path, label] of [
		[SERIES_1, '計画中'],
		[SERIES_2, '進行中'],
		[SERIES_3, '完成'],
	] as const) {
		test(`${path} に「${label}」を表示する`, async ({ page }) => {
			await page.goto(path);
			await expect(page.locator('.post-header .badge')).toHaveText(['制作記', label]);
		});
	}

	test('制作記でない記事には、進み具合を出さない', async ({ page }) => {
		await page.goto(LONELY);
		await expect(page.locator('.post-header .badge')).toHaveText(['コラム']);
	});
});

test.describe('PR の表示', () => {
	test('sponsored: true の記事では、タイトルの近くに「PR」を出す', async ({ page }) => {
		await page.goto(SPONSORED);
		const pr = page.locator('.post-header .badge-pr');
		await expect(pr).toHaveText('PR');
		// タイトルのすぐ上の行にある
		const prBox = (await pr.boundingBox())!;
		const titleBox = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
		expect(titleBox.y - (prBox.y + prBox.height)).toBeLessThan(40);
		expect(titleBox.y).toBeGreaterThan(prBox.y);
		await expect(page.locator('.post-sponsored')).toHaveText('この記事は広告・PR を含みます。');
	});

	test('sponsored でない記事には、「PR」を出さない', async ({ page }) => {
		await page.goto(SERIES_1);
		await expect(page.locator('.badge-pr')).toHaveCount(0);
		await expect(page.locator('.post-sponsored')).toHaveCount(0);
	});
});

test.describe('このメディアについて', () => {
	test('本文のあとに、ロゴと連絡先だけを置く', async ({ page }) => {
		await page.goto(SERIES_1);
		const about = page.getByRole('complementary', { name: 'このメディアについて' });
		await expect(about).toBeVisible();
		// 見出しは読み上げ用にだけ置き、紹介文や運営者は出さない
		const heading = about.getByRole('heading', { level: 2 });
		await expect(heading).toHaveClass(/visually-hidden/);
		await expect(about.locator('p')).toHaveText(['お仕事のご依頼・お問い合わせ']);
		await expect(about).not.toContainText('運営');
		await expect(about).not.toContainText('WEBメディアです');
		const logo = about.locator('img.about-media-logo');
		await expect(logo).toHaveAttribute('src', '/logo/hsnsoftio-logo.svg');
		await expect(logo).toHaveAttribute('alt', 'ホシノソフトウェア');
		expect(
			await logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
		).toBe(true);

		// 連絡先は、トップのページではなく、メールアドレスに直接つなぐ
		const link = about.getByRole('link');
		await expect(link).toHaveAttribute('href', 'mailto:contact@hsnsoft.io');
		await expect(link).toHaveText('contact@hsnsoft.io');
		await expect(about).toContainText('お仕事のご依頼・お問い合わせ');

		// ロゴは、連絡先の左にある
		const logoBox = (await logo.boundingBox())!;
		const contactBox = (await about.locator('.about-media-contact').boundingBox())!;
		expect(logoBox.x + logoBox.width).toBeLessThanOrEqual(contactBox.x);

		// 本文より後ろにある
		const isAfterProse = await page.evaluate(() => {
			const prose = document.querySelector('.prose');
			const box = document.querySelector('.about-media');
			return (
				!!prose &&
				!!box &&
				!!(prose.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING)
			);
		});
		expect(isAfterProse).toBe(true);
	});

	test('記事のページのフッターにも、連絡先のメールアドレスがある', async ({ page }) => {
		await page.goto(SERIES_1);
		await expect(page.locator('body > footer a[href="mailto:contact@hsnsoft.io"]')).toBeVisible();
	});

	test('筆者の名前を出さない', async ({ page }) => {
		await page.goto(SERIES_1);
		await expect(page.locator('[rel="author"], .author, meta[name="author"]')).toHaveCount(0);
	});
});

test.describe('関連記事', () => {
	test('同じ連載を先に、同じタグの記事を続けて、3 件まで表示する', async ({ page }) => {
		await page.goto(SERIES_2);
		const section = page.getByRole('region', { name: '関連記事' });
		// 同じ連載の第 1 回(タグも同じ)、第 3 回、同じタグのうち新しい sponsored-review の順。
		// 同じタグの tag-only-column は 4 件目なので出さない
		expect(await hrefs(page, '.related-posts a')).toEqual([SERIES_1, SERIES_3, SPONSORED]);
		await expect(section.locator('img')).toHaveCount(3);
	});

	test('記事自身を関連記事に含めない', async ({ page }) => {
		for (const path of ALL_POSTS) {
			await page.goto(path);
			expect(await hrefs(page, '.related-posts a'), path).not.toContain(path);
		}
	});

	test('関連する記事がなければ、関連記事の欄を出さない', async ({ page }) => {
		await page.goto(LONELY);
		await expect(page.locator('.related-posts')).toHaveCount(0);
	});
});

test.describe('OGP', () => {
	test('og:type は article で、og:image にカバー画像を使い、公開日時と更新日時を出す', async ({
		page,
		request,
	}) => {
		await page.goto(SERIES_2);
		expect(await meta(page, 'og:type')).toBe('article');

		const ogImage = await meta(page, 'og:image');
		const pathname = new URL(ogImage!).pathname;
		expect(pathname).toMatch(/^\/_astro\/hero\..+\.jpe?g$/);
		const response = await request.get(pathname);
		expect(response.status()).toBe(200);
		expect(await meta(page, 'og:image:alt')).toBe('第 2 回のカバー画像');
		expect(await meta(page, 'og:image:width')).toBe('1200');
		expect(await meta(page, 'og:image:height')).toBe('630');

		expect(await meta(page, 'article:published_time')).toBe('2026-11-10T00:00:00.000Z');
		expect(await meta(page, 'article:modified_time')).toBe('2026-11-12T00:00:00.000Z');
		const tags = await page
			.locator('meta[property="article:tag"]')
			.evaluateAll((els) => els.map((el) => el.getAttribute('content')));
		expect(tags).toEqual(['ソーラー', '配線']);
	});

	test('更新日のない記事には、article:modified_time を出さない', async ({ page }) => {
		await page.goto(SERIES_1);
		expect(await meta(page, 'article:published_time')).toBe('2026-11-01T00:00:00.000Z');
		await expect(page.locator('meta[property="article:modified_time"]')).toHaveCount(0);
	});

	test('記事でないページには、article の情報を出さない', async ({ page }) => {
		await page.goto('/');
		expect(await meta(page, 'og:type')).toBe('website');
		await expect(page.locator('meta[property^="article:"]')).toHaveCount(0);
	});
});

test.describe('幅 375px の画面', () => {
	test.use({ viewport: { width: 375, height: 812 } });

	for (const path of ALL_POSTS) {
		test(`${path} に横スクロールが出ない`, async ({ page }) => {
			await page.goto(path);
			const { scrollWidth, clientWidth } = await page.evaluate(() => ({
				scrollWidth: document.documentElement.scrollWidth,
				clientWidth: document.documentElement.clientWidth,
			}));
			expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
		});
	}
});

test.describe('目次', () => {
	const WIDE = { width: 1280, height: 800 };
	const NARROW = { width: 375, height: 812 };

	/** 本文の h2 と h3 の id。目次はこれと同じ順、同じ数になる */
	async function proseHeadingIds(page: Page) {
		return page.locator('.prose :is(h2, h3)').evaluateAll((els) => els.map((el) => `#${el.id}`));
	}

	/** 見出しが画面の中にあり、ほかの要素に隠れていない */
	async function expectHeadingUncovered(page: Page, id: string) {
		const result = await page.evaluate((id) => {
			const heading = document.getElementById(id)!;
			const box = heading.getBoundingClientRect();
			const x = box.left + Math.min(box.width / 2, 40);
			const y = box.top + box.height / 2;
			const hit = document.elementFromPoint(x, y);
			return { top: box.top, covered: !hit || !heading.contains(hit) };
		}, id);
		expect(result.top).toBeGreaterThanOrEqual(0);
		expect(result.top).toBeLessThan(200);
		expect(result.covered).toBe(false);
	}

	test.describe('広い画面', () => {
		test.use({ viewport: WIDE });

		for (const [path, format] of [
			[SERIES_3, 'MDX'],
			[SERIES_2, 'Markdown'],
		] as const) {
			test(`${format} の記事で、本文の h2 と h3 だけを、見出しへのリンクにする`, async ({
				page,
			}) => {
				await page.goto(path);
				const toc = page.getByRole('navigation', { name: '目次' });
				await expect(toc).toBeVisible();
				const ids = await proseHeadingIds(page);
				expect(ids.length).toBeGreaterThan(0);
				expect(await hrefs(page, '.toc-side a')).toEqual(ids);
			});
		}

		test('タイトル、h4、このメディアについて、関連記事の見出しを含めない', async ({ page }) => {
			await page.goto(SERIES_3);
			const toc = page.locator('.toc-side .toc-list');
			await expect(toc).not.toContainText('テスト連載の第 3 回');
			await expect(toc).not.toContainText('h4');
			await expect(toc).not.toContainText('このメディアについて');
			await expect(toc).not.toContainText('関連記事');
			await expect(page.locator('.toc-side .toc-list li')).toHaveCount(36);
			await expect(page.locator('.toc-side .toc-title')).toHaveText('目次');
		});

		test('本文の右に置き、スクロールしても画面の上部に固定する', async ({ page }) => {
			await page.goto(SERIES_3);
			const side = page.locator('.toc-side');
			await expect(page.locator('.toc-inline')).toBeHidden();
			const proseBox = (await page.locator('.prose').boundingBox())!;
			const sideBox = (await side.boundingBox())!;
			expect(sideBox.x).toBeGreaterThanOrEqual(proseBox.x + proseBox.width);

			// 本文の列は、ヘッダーと揃うように中央に置く
			const siteName = (await page.locator('.site-name').boundingBox())!;
			expect(Math.abs(siteName.x - proseBox.x)).toBeLessThanOrEqual(1);

			await page.evaluate(() => window.scrollTo(0, 4000));
			await expect.poll(async () => (await side.boundingBox())!.y).toBeGreaterThanOrEqual(0);
			const scrolled = (await side.boundingBox())!;
			expect(scrolled.y).toBeLessThan(40);
		});

		test('目次が画面より長いときは、目次の中でスクロールする', async ({ page }) => {
			await page.goto(SERIES_3);
			const size = await page.locator('.toc-side').evaluate((el) => ({
				overflowY: getComputedStyle(el).overflowY,
				clientHeight: el.clientHeight,
				scrollHeight: el.scrollHeight,
			}));
			expect(size.overflowY).toBe('auto');
			expect(size.clientHeight).toBeLessThanOrEqual(WIDE.height);
			expect(size.scrollHeight).toBeGreaterThan(size.clientHeight);
		});

		test('いま読んでいる見出しを強調し、目次の中で見えるようにする', async ({ page }) => {
			await page.goto(SERIES_3);
			const current = page.locator('.toc-side a[aria-current]');

			const ids = await proseHeadingIds(page);
			for (const id of [ids[0], ids[20], ids.at(-1)!]) {
				await page.evaluate((id) => {
					const top = document.getElementById(id)!.getBoundingClientRect().top;
					window.scrollBy(0, top - 10);
				}, id.slice(1));
				await expect(current).toHaveCount(1);
				await expect(current).toHaveAttribute('href', id);
				await expect(current).toHaveCSS('font-weight', '700');
				// 目次の枠の中に、項目がまるごと見えている
				await expect
					.poll(() =>
						current.evaluate((link) => {
							const box = link.getBoundingClientRect();
							const side = link.closest('.toc-side')!.getBoundingClientRect();
							return box.top >= side.top && box.bottom <= side.bottom;
						}),
					)
					.toBe(true);
			}
		});

		test('目次から移ったとき、見出しが隠れない', async ({ page }) => {
			await page.goto(SERIES_3);
			const link = page.locator('.toc-side a').nth(25);
			const id = (await link.getAttribute('href'))!.slice(1);
			await link.click();
			await expect(page).toHaveURL(new RegExp(`#${encodeURIComponent(id)}$`));
			await expectHeadingUncovered(page, decodeURIComponent(id));
			await expect(page.locator('.toc-side a[aria-current]')).toHaveAttribute('href', `#${id}`);
		});
	});

	test.describe('狭い画面', () => {
		test.use({ viewport: NARROW });

		test('本文の前に、閉じた「目次」を置き、開くと見出しへのリンクが出る', async ({ page }) => {
			await page.goto(SERIES_3);
			const details = page.locator('details.toc-inline');
			await expect(details).toBeVisible();
			await expect(details).not.toHaveAttribute('open');
			await expect(page.locator('.toc-side')).toBeHidden();
			await expect(details.locator('summary')).toHaveText('目次');
			await expect(details.locator('a').first()).toBeHidden();

			// 本文の前にある
			const isBeforeProse = await page.evaluate(() => {
				const toc = document.querySelector('details.toc-inline')!;
				const prose = document.querySelector('.prose')!;
				return !!(toc.compareDocumentPosition(prose) & Node.DOCUMENT_POSITION_FOLLOWING);
			});
			expect(isBeforeProse).toBe(true);

			await details.locator('summary').click();
			await expect(details).toHaveAttribute('open');
			await expect(page.getByRole('navigation', { name: '目次' })).toBeVisible();
			expect(await hrefs(page, '.toc-inline a')).toEqual(await proseHeadingIds(page));

			// 開いても横スクロールが出ない
			const { scrollWidth, clientWidth } = await page.evaluate(() => ({
				scrollWidth: document.documentElement.scrollWidth,
				clientWidth: document.documentElement.clientWidth,
			}));
			expect(scrollWidth).toBeLessThanOrEqual(clientWidth);

			const link = details.locator('a').nth(10);
			const id = (await link.getAttribute('href'))!.slice(1);
			await link.click();
			await expectHeadingUncovered(page, decodeURIComponent(id));
		});
	});

	test.describe('JavaScript が動かないとき', () => {
		test.use({ javaScriptEnabled: false, viewport: WIDE });

		test('目次のリンクで、見出しへ移れる', async ({ page }) => {
			await page.goto(SERIES_3);
			const link = page.locator('.toc-side a').nth(30);
			const id = (await link.getAttribute('href'))!.slice(1);
			await link.click();
			await expect(page).toHaveURL(new RegExp(`#${encodeURIComponent(id)}$`));
			await expectHeadingUncovered(page, decodeURIComponent(id));
		});
	});

	test('見出しがない記事には、目次を出さない', async ({ page }) => {
		for (const viewport of [WIDE, NARROW]) {
			await page.setViewportSize(viewport);
			await page.goto(SERIES_1);
			await expect(page.locator('.toc')).toHaveCount(0);
			await expect(page.getByText('目次', { exact: true })).toHaveCount(0);
		}
	});
});
