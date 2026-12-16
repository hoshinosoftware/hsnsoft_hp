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
		await expect(page.locator('main')).toContainText(
			'このホームページで配布するファイルには、OpenPGPの分離署名を設けています。',
		);

		const key = page.locator('.pgp-key');
		await expect(key).toHaveCount(1);
		await expect(key).toHaveAttribute('data-status', 'current');
		await expect(key.locator('.pgp-key-status')).toHaveText('有効');
		const year = await key.getAttribute('data-year');
		await expect(key.locator('a.pgp-key-download')).toHaveAttribute(
			'href',
			`/pgp/hsnsoft_${year}_pgp.asc`,
		);
		await expect(key.locator('.pgp-key-fingerprint')).toHaveText(
			/^([0-9A-F]{4} ){4}[0-9A-F]{4} {2}([0-9A-F]{4} ){4}[0-9A-F]{4}$/,
		);
		await expect(key).toContainText(`${year}/12/31`);
		// 項目は IPA の公開鍵のページ(https://www.ipa.go.jp/security/todokede/pgp.html)の順にそろえる
		await expect(key.locator('dt')).toHaveText([
			'鍵 ID',
			'鍵タイプ',
			'有効期限',
			'フィンガープリント',
			'ユーザー ID',
			'公開鍵',
		]);
		const fingerprint = (await key.locator('.pgp-key-fingerprint').textContent())!.replaceAll(
			' ',
			'',
		);
		await expect(key.locator('.pgp-key-id')).toHaveText(fingerprint.slice(-16));
		await expect(key.locator('.pgp-key-type')).toContainText('(署名用)');
		// ユーザー ID は、メールアドレスを集められにくいように画像で出し、HTML には書かない
		const userId = key.locator('.pgp-key-user-id img');
		await expect(userId).toHaveAttribute('src', `/pgp/hsnsoft_${year}_uid.png`);
		await expect(userId).toHaveAttribute('alt', /^.+\(メールアドレスを含むユーザー ID の画像\)$/);
		expect(
			await userId.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
		).toBe(true);
		for (const path of ['/security/', '/security/pgp/']) {
			const html = await (await page.request.get(path)).text();
			expect(html, path).not.toContain('devops@');
		}
		await expect(key.locator('dd').last()).toHaveText(`hsnsoft_${year}_pgp.asc (keys.openpgp.org)`);

		const list = page.locator('main a', { hasText: '公開鍵の一覧' });
		await expect(list).toHaveAttribute('href', '/security/pgp/');
		// 一覧へのリンクは、鍵の下に右寄せで置く
		const keyBox = (await key.boundingBox())!;
		const listBox = (await list.boundingBox())!;
		expect(listBox.y).toBeGreaterThan(keyBox.y + keyBox.height - 1);
		expect(listBox.x + listBox.width).toBeCloseTo(keyBox.x + keyBox.width, 0);

		await expect(page.getByRole('heading', { level: 2, name: '鍵の運用方針' })).toBeVisible();
		await expect(page.locator('.security-policy')).toContainText(
			'1 年ごとに新しい鍵へ切り替えます',
		);
	});
});

test.describe('公開鍵の一覧のページ', () => {
	test('鍵のボックスだけを、新しい年から並べる', async ({ page }) => {
		const { year, fingerprint } = await currentKey(page);

		const response = await page.goto('/security/pgp/');
		expect(response?.status()).toBe(200);
		await expect(page.locator('h1')).toHaveText('公開鍵の一覧');
		// 見出しと鍵のボックスのほかは置かない
		expect(
			await page.locator('main > *').evaluateAll((els) => els.map((el) => el.tagName)),
		).toEqual(['H1', 'UL']);
		expect(
			await page
				.locator('main > ul > *')
				.evaluateAll((els) => els.map((el) => el.className.split(' ')[0])),
		).toEqual(Array(await page.locator('.pgp-key').count()).fill('pgp-key'));

		const current = page.locator(`.pgp-key[data-year="${year}"]`);
		await expect(current).toHaveAttribute('data-status', 'current');
		await expect(current.locator('.pgp-key-fingerprint')).toHaveText(fingerprint);
		await expect(current.locator('a.pgp-key-download')).toHaveAttribute(
			'href',
			`/pgp/hsnsoft_${year}_pgp.asc`,
		);
		await expect(current.locator('a.pgp-key-keyserver')).toHaveAttribute(
			'href',
			`https://keys.openpgp.org/search?q=${fingerprint.replaceAll(' ', '')}`,
		);

		const years = await page
			.locator('.pgp-key')
			.evaluateAll((els) => els.map((el) => el.getAttribute('data-year') ?? ''));
		expect(years).toEqual([...years].sort().reverse());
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
