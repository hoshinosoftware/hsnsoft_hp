import { expect, type Page, test } from '@playwright/test';

// 本番のビルドで確かめる。現行の鍵はビルドした日で変わるので、年はセキュリティのページから読む

async function currentKey(page: Page): Promise<{ year: string; fingerprint: string }> {
	await page.goto('/security/');
	const key = page.locator('.pgp-key');
	const year = await key.getAttribute('data-year');
	expect(year, 'セキュリティのページの鍵の年').toMatch(/^\d{4}$/);
	const fingerprint = (await key.locator('.pgp-key-fingerprint').textContent()) ?? '';
	return { year: year!, fingerprint };
}

test.describe('セキュリティのページ', () => {
	test('現行の鍵だけを出し、その下に公開鍵の一覧へのリンクを置く', async ({ page }) => {
		const response = await page.goto('/security/');
		expect(response?.status()).toBe(200);
		await expect(page.locator('h1')).toHaveText('セキュリティ');

		const key = page.locator('.pgp-key');
		await expect(key).toHaveCount(1);
		await expect(key).toHaveAttribute('data-status', 'current');
		await expect(key.locator('.pgp-key-status')).toHaveText('現行');
		const year = await key.getAttribute('data-year');
		await expect(key.locator('a.pgp-key-download')).toHaveAttribute('href', `/pgp/${year}.asc`);
		await expect(key.locator('.pgp-key-fingerprint')).toHaveText(
			/^([0-9A-F]{4} ){4}[0-9A-F]{4} {2}([0-9A-F]{4} ){4}[0-9A-F]{4}$/,
		);
		await expect(key).toContainText(`${year}/12/31`);

		const list = page.locator('main a', { hasText: '公開鍵の一覧' });
		await expect(list).toHaveAttribute('href', '/security/pgp/');
		// 一覧へのリンクは、鍵の下に置く
		const keyBox = (await key.boundingBox())!;
		const listBox = (await list.boundingBox())!;
		expect(listBox.y).toBeGreaterThan(keyBox.y + keyBox.height - 1);
	});
});

test.describe('公開鍵の一覧のページ', () => {
	test('署名の方式、鍵、検証のしかたを出す', async ({ page }) => {
		const { year, fingerprint } = await currentKey(page);

		const response = await page.goto('/security/pgp/');
		expect(response?.status()).toBe(200);
		await expect(page.locator('h1')).toHaveText('公開鍵の一覧');
		const spec = page.locator('.pgp-spec');
		for (const text of ['OpenPGP', '分離署名', 'EdDSA', 'SHA-512']) {
			await expect(spec).toContainText(text);
		}
		await expect(page.locator('main')).toContainText(
			'署名を検証したときに表示されるフィンガープリントと一致する鍵を使ってください',
		);

		const current = page.locator(`.pgp-key[data-year="${year}"]`);
		await expect(current).toHaveAttribute('data-status', 'current');
		await expect(current.locator('.pgp-key-fingerprint')).toHaveText(fingerprint);
		await expect(current.locator('a.pgp-key-download')).toHaveAttribute('href', `/pgp/${year}.asc`);
		await expect(current.locator('a.pgp-key-keyserver')).toHaveAttribute(
			'href',
			`https://keys.openpgp.org/search?q=${fingerprint.replaceAll(' ', '')}`,
		);

		const years = await page
			.locator('.pgp-key')
			.evaluateAll((els) => els.map((el) => el.getAttribute('data-year') ?? ''));
		expect(years).toEqual([...years].sort().reverse());

		await expect(page.locator('.pgp-verify-steps ol')).toHaveCount(2);
	});

	test('すべての年の公開鍵をダウンロードできる', async ({ page, request }) => {
		await page.goto('/security/pgp/');
		const hrefs = await page
			.locator('a.pgp-key-download')
			.evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));
		expect(hrefs.length).toBeGreaterThan(0);
		for (const href of hrefs) {
			const response = await request.get(href);
			expect(response.status(), href).toBe(200);
			const body = await response.text();
			expect(body.split(/\r?\n/)[0], href).toBe('-----BEGIN PGP PUBLIC KEY BLOCK-----');
			expect(body, href).not.toContain('PRIVATE KEY');
		}
	});

	test('特定のツールを前提にした説明をしない(ツール名は例として挙げるだけ)', async ({ page }) => {
		await page.goto('/security/pgp/');
		const text = (await page.locator('main').textContent()) ?? '';
		expect(text).toContain('例: GnuPG 2.1 以降、Kleopatra、GPG Suite');
		for (const tool of ['GnuPG', 'Kleopatra', 'GPG Suite', 'gpg ']) {
			expect(text.split(tool).length - 1, tool).toBeLessThanOrEqual(1);
		}
	});
});

test.describe('プライバシーポリシーのページ', () => {
	test('準備中のページを出す', async ({ page }) => {
		const response = await page.goto('/privacy/');
		expect(response?.status()).toBe(200);
		await expect(page.locator('h1')).toHaveText('プライバシーポリシー');
		await expect(page.locator('main')).toContainText('準備中');
	});
});

test.describe('テスト用の配布ファイル', () => {
	test('テスト用の zip と署名(tests/fixtures/public/)は、本番に出さない', async ({ request }) => {
		const dir = '/program/pgp_test_use2026pgpkey/';
		for (const name of ['pgp_test_use2026pgpkey.zip', 'pgp_test_use2026pgpkey.zip.asc']) {
			const response = await request.get(`${dir}${name}`);
			expect(response.status(), name).toBe(404);
		}
	});
});
