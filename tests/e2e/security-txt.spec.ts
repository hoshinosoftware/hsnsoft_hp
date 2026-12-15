import { expect, test } from '@playwright/test';

const DAY_MS = 24 * 60 * 60 * 1000;

test.describe('security.txt', () => {
	test('200 を返し、必要な項目と、現行の鍵の期限までの Expires を含む', async ({ request }) => {
		const response = await request.get('/.well-known/security.txt');
		expect(response.status()).toBe(200);

		const body = await response.text();
		expect(body).toMatch(/^Contact: \S+$/m);
		expect(body).toMatch(/^Canonical: \S+$/m);

		const expires = body.match(/^Expires: (\S+)$/m)?.[1];
		expect(expires, 'Expires の行がある').toBeTruthy();
		const expiresAt = Date.parse(expires!);
		expect(Number.isNaN(expiresAt), `Expires が日時として読める: ${expires}`).toBe(false);
		expect(expiresAt).toBeGreaterThan(Date.now());
		expect(expiresAt - Date.now()).toBeLessThanOrEqual(330 * DAY_MS);

		// Encryption は現行の公開鍵で、Expires はその鍵の期限(日本時間のその日の終わり)より後にしない
		const encryption = body.match(/^Encryption: (\S+)$/m)?.[1];
		expect(encryption).toMatch(/^https:\/\/hsnsoft\.io\/pgp\/hsnsoft_\d{4}_pgp\.asc$/);
		const keyFile = new URL(encryption!).pathname;
		expect((await request.get(keyFile)).status()).toBe(200);
		const keyPage = await (await request.get('/security/pgp/')).text();
		const year = keyFile.match(/hsnsoft_(\d{4})_pgp\.asc$/)![1];
		const keyExpires = keyPage.match(
			new RegExp(`data-year="${year}" data-status="current"[\\s\\S]*?(\\d{4})/(\\d{2})/(\\d{2})`),
		);
		expect(keyExpires, `鍵の一覧で ${year} 年の鍵が現行`).toBeTruthy();
		const [, y, m, d] = keyExpires!;
		expect(expiresAt).toBeLessThanOrEqual(Date.parse(`${y}-${m}-${d}T23:59:59+09:00`));

		expect(body).toContain('https://hsnsoft.io/security/pgp/');
	});
});
