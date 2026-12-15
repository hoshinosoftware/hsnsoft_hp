import { expect, type Page, test } from '@playwright/test';

// 本番のビルドで確かめる。現行の鍵はビルドした日で変わるので、年はフッターから読む

async function currentKeyYear(page: Page): Promise<string> {
	await page.goto('/');
	const href = await page.locator('body > footer a.footer-pgp-key').getAttribute('href');
	const year = href?.match(/^\/pgp\/(\d{4})\.asc$/)?.[1];
	expect(year, `フッターの公開鍵のリンク: ${href}`).toBeTruthy();
	return year!;
}

test.describe('フッターの公開鍵', () => {
	test('現行の公開鍵、フィンガープリント、鍵の一覧へのリンクを出す', async ({ page }) => {
		const year = await currentKeyYear(page);
		const footer = page.locator('body > footer .footer-pgp');
		await expect(footer.locator('a.footer-pgp-key')).toHaveText(`${year}年の公開鍵`);
		await expect(footer.locator('a.footer-pgp-list')).toHaveAttribute('href', '/pgp/');
		await expect(footer.locator('.footer-pgp-fingerprint code')).toHaveText(
			/^([0-9A-F]{4} ){4}[0-9A-F]{4} {2}([0-9A-F]{4} ){4}[0-9A-F]{4}$/,
		);
		// 過去の鍵はフッターに並べない
		await expect(footer.locator('a[href$=".asc"]')).toHaveCount(1);
	});
});

test.describe('鍵の一覧のページ', () => {
	test('署名の方式、鍵、検証のしかたを出す', async ({ page }) => {
		const year = await currentKeyYear(page);
		const footerFingerprint = await page.locator('.footer-pgp-fingerprint code').textContent();

		const response = await page.goto('/pgp/');
		expect(response?.status()).toBe(200);
		await expect(page.locator('h1')).toHaveText('OpenPGP 公開鍵');
		const spec = page.locator('.pgp-spec');
		for (const text of ['OpenPGP', '分離署名', 'EdDSA', 'SHA-512']) {
			await expect(spec).toContainText(text);
		}
		await expect(page.locator('main')).toContainText(
			'署名を検証したときに表示されるフィンガープリントと一致する鍵を使ってください',
		);

		const current = page.locator(`.pgp-key[data-year="${year}"]`);
		await expect(current).toHaveAttribute('data-status', 'current');
		await expect(current.locator('.pgp-key-status')).toHaveText('現行');
		await expect(current.locator('.pgp-key-fingerprint')).toHaveText(footerFingerprint!);
		await expect(current).toContainText(`${year}/12/31`);
		await expect(current.locator('a.pgp-key-download')).toHaveAttribute('href', `/pgp/${year}.asc`);
		const fingerprint = footerFingerprint!.replaceAll(' ', '');
		await expect(current.locator('a.pgp-key-keyserver')).toHaveAttribute(
			'href',
			`https://keys.openpgp.org/search?q=${fingerprint}`,
		);

		const years = await page
			.locator('.pgp-key')
			.evaluateAll((els) => els.map((el) => el.getAttribute('data-year') ?? ''));
		expect(years).toEqual([...years].sort().reverse());

		await expect(page.locator('.pgp-verify-steps ol')).toHaveCount(2);
	});

	test('すべての年の公開鍵をダウンロードできる', async ({ page, request }) => {
		await page.goto('/pgp/');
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
		await page.goto('/pgp/');
		const text = (await page.locator('main').textContent()) ?? '';
		expect(text).toContain('例: GnuPG 2.1 以降、Kleopatra、GPG Suite');
		for (const tool of ['GnuPG', 'Kleopatra', 'GPG Suite', 'gpg ']) {
			expect(text.split(tool).length - 1, tool).toBeLessThanOrEqual(1);
		}
	});
});

test.describe('配布するファイル', () => {
	test('テスト用の zip と署名を配信する', async ({ request }) => {
		const dir = '/program/pgp_test_use2026pgpkey/';
		const zip = await request.get(`${dir}pgp_test_use2026pgpkey.zip`);
		expect(zip.status()).toBe(200);
		expect((await zip.body()).subarray(0, 2).toString()).toBe('PK');
		const signature = await request.get(`${dir}pgp_test_use2026pgpkey.zip.asc`);
		expect(signature.status()).toBe(200);
		expect((await signature.text()).split(/\r?\n/)[0]).toBe('-----BEGIN PGP SIGNATURE-----');
	});
});
