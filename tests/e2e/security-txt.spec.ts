import { expect, test } from '@playwright/test';

const DAY_MS = 24 * 60 * 60 * 1000;

test.describe('security.txt', () => {
	test('200 を返し、必要な項目と十分先の Expires を含む', async ({ request }) => {
		const response = await request.get('/.well-known/security.txt');
		expect(response.status()).toBe(200);

		const body = await response.text();
		expect(body).toMatch(/^Contact: \S+$/m);
		expect(body).toMatch(/^Canonical: \S+$/m);

		const expires = body.match(/^Expires: (\S+)$/m)?.[1];
		expect(expires, 'Expires の行がある').toBeTruthy();
		const expiresAt = Date.parse(expires!);
		expect(Number.isNaN(expiresAt), `Expires が日時として読める: ${expires}`).toBe(false);
		expect(expiresAt - Date.now()).toBeGreaterThanOrEqual(300 * DAY_MS);
	});
});
