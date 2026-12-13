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
