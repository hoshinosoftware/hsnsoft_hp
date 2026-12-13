import { expect, test } from '@playwright/test';

const pages = ['/', '/magazine/'];

for (const path of pages) {
	test(`${path} にファビコンが設定され、画像を取得できる`, async ({ page, request }) => {
		await page.goto(path);

		const icons = await page
			.locator('link[rel="icon"]')
			.evaluateAll((els) =>
				els.map((el) => ({ sizes: el.getAttribute('sizes'), href: el.getAttribute('href') ?? '' })),
			);
		expect(icons.map((icon) => icon.sizes)).toEqual(['16x16', '32x32', '48x48', '192x192']);

		const appleTouchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
		const hrefs = [...icons.map((icon) => icon.href), appleTouchIcon ?? ''];

		for (const href of hrefs) {
			const response = await request.get(href);
			expect(response.status(), `icon: ${href}`).toBe(200);
			expect(response.headers()['content-type'], `icon: ${href}`).toContain('image/png');
		}
	});
}

test('manifest に 192 と 512 のアイコンがあり、取得できる', async ({ page, request }) => {
	await page.goto('/');
	const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
	const manifest = await (await request.get(manifestHref!)).json();

	expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual([
		'192x192',
		'512x512',
	]);
	for (const icon of manifest.icons as { src: string }[]) {
		const response = await request.get(icon.src);
		expect(response.status(), `icon: ${icon.src}`).toBe(200);
	}
});
