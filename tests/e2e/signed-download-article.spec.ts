import { expect, test } from '@playwright/test';

// テスト用の記事と鍵(tests/fixtures/content/)を、今日を 2026-06-01 に固定してビルドしたサイトを使う
// (playwright.config.ts の article)。2025 年の鍵は期限切れ、2026 年は現行、2027 年は次期になる
const POST = '/magazine/signed-download/';
const FINGERPRINT_2026 = '410B672DB543B7E8529B5550948A0D7D9A8BB4BF';
const ZIP = '/program/pgp_test_use2026pgpkey/pgp_test_use2026pgpkey.zip';

test.describe('署名付きの zip(記事用のコンポーネント)', () => {
	test('説明、zip と署名、鍵、フィンガープリント、有効期限、一覧へのリンクを出す', async ({
		page,
	}) => {
		await page.goto(POST);
		const box = page.locator('.signed-download').first();
		await expect(box).toContainText('この zip には OpenPGP の分離署名が付いています');
		await expect(box.locator('a.signed-download-zip')).toHaveAttribute('href', ZIP);
		await expect(box.locator('a.signed-download-signature')).toHaveAttribute('href', `${ZIP}.asc`);
		await expect(box.locator('a.signed-download-key-link')).toHaveAttribute(
			'href',
			'/pgp/hsnsoft_2026_pgp.asc',
		);
		await expect(box.locator('a.signed-download-keyserver')).toHaveAttribute(
			'href',
			`https://keys.openpgp.org/search?q=${FINGERPRINT_2026}`,
		);
		await expect(box.locator('.signed-download-fingerprint')).toHaveText(
			'410B 672D B543 B7E8 529B  5550 948A 0D7D 9A8B B4BF',
		);
		await expect(box).toContainText('2026/12/31');
		await expect(box.locator('a[href="/security/pgp/"]')).toHaveCount(2);
		await expect(box.locator('.signed-download-expired')).toHaveCount(0);
	});

	test('zip、署名、公開鍵をダウンロードできる', async ({ page, request }) => {
		await page.goto(POST);
		const box = page.locator('.signed-download').first();
		const firstLines: Record<string, string> = {
			'a.signed-download-signature': '-----BEGIN PGP SIGNATURE-----',
			'a.signed-download-key-link': '-----BEGIN PGP PUBLIC KEY BLOCK-----',
		};
		for (const [selector, firstLine] of Object.entries(firstLines)) {
			const href = (await box.locator(selector).getAttribute('href'))!;
			const response = await request.get(href);
			expect(response.status(), href).toBe(200);
			expect((await response.text()).split(/\r?\n/)[0], href).toBe(firstLine);
		}
		const zip = await request.get(
			(await box.locator('a.signed-download-zip').getAttribute('href'))!,
		);
		expect(zip.status()).toBe(200);
		expect((await zip.body()).subarray(0, 2).toString()).toBe('PK');
	});

	test('検証のしかたは折りたたんであり、開くと 2 つの場合の手順を出す', async ({ page }) => {
		await page.goto(POST);
		const details = page.locator('.signed-download').first().locator('details');
		await expect(details.locator('ol').first()).toBeHidden();
		await details.locator('summary').click();
		await expect(details.locator('ol')).toHaveCount(2);
		await expect(details.locator('ol').first()).toBeVisible();
		await expect(details).toContainText('例: GnuPG 2.1 以降、Kleopatra、GPG Suite');
		// 特定のツールを前提にせず、ツール名は例として 1 回だけ挙げる
		const text = (await details.textContent()) ?? '';
		for (const tool of ['GnuPG', 'Kleopatra', 'GPG Suite', 'gpg ']) {
			expect(text.split(tool).length - 1, tool).toBeLessThanOrEqual(1);
		}
	});

	test('期限が切れた鍵の年を指定すると、期限内の署名である旨の注記を出す', async ({ page }) => {
		await page.goto(POST);
		const box = page.locator('.signed-download').nth(1);
		await expect(box.locator('a.signed-download-key-link')).toHaveAttribute(
			'href',
			'/pgp/hsnsoft_2025_pgp.asc',
		);
		await expect(box.locator('.signed-download-expired')).toContainText(
			'署名は期限内に作成したものです',
		);
		await expect(box.locator('.signed-download-expired')).toContainText(
			'期限切れの注意が表示されても',
		);
	});
});

test.describe('鍵の一覧のページ(期限切れと次期の鍵があるとき)', () => {
	test('新しい順に並べ、状態を出す', async ({ page }) => {
		await page.goto('/security/pgp/');
		const keys = page.locator('.pgp-key');
		expect(
			await keys.evaluateAll((els) =>
				els.map((el) => [el.getAttribute('data-year'), el.getAttribute('data-status')]),
			),
		).toEqual([
			['2027', 'upcoming'],
			['2026', 'current'],
			['2025', 'expired'],
		]);
		await expect(keys.locator('.pgp-key-status')).toHaveText(['次期', '現行', '期限切れ']);
	});

	test('鍵を取り込まずに検証して表示されたフィンガープリントで、鍵を見つけられる', async ({
		page,
	}) => {
		// ツールによっては空白なしで表示する(GnuPG は「using EDDSA key 410B672D…」)ので、空白を除いて見比べる
		await page.goto('/security/pgp/');
		const fingerprints = await page
			.locator('.pgp-key')
			.evaluateAll((els) =>
				els.map((el) => [
					el.getAttribute('data-year'),
					el.querySelector('.pgp-key-fingerprint')?.textContent?.replace(/\s/g, ''),
				]),
			);
		const found = fingerprints.find(([, fingerprint]) => fingerprint === FINGERPRINT_2026);
		expect(found?.[0]).toBe('2026');
		await expect(page.locator('.pgp-key[data-year="2026"] a.pgp-key-download')).toHaveAttribute(
			'href',
			'/pgp/hsnsoft_2026_pgp.asc',
		);
	});

	test('セキュリティのページには、期限切れと次期の鍵を出さず、現行の鍵だけを出す', async ({
		page,
	}) => {
		await page.goto('/security/');
		const key = page.locator('.pgp-key');
		await expect(key).toHaveCount(1);
		await expect(key).toHaveAttribute('data-year', '2026');
		await expect(key.locator('a.pgp-key-download')).toHaveAttribute(
			'href',
			'/pgp/hsnsoft_2026_pgp.asc',
		);
	});
});
