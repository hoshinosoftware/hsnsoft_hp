import { expect, test } from '@playwright/test';

// 本番の記事でビルドしたサイトを使う。公開の記事がまだないあいだは、一覧に「まだ記事はありません」を出す
test('記事が 0 件のときは、「まだ記事はありません」だけを出す', async ({ page }) => {
	await page.goto('/magazine/');
	const hasPosts = (await page.locator('.magazine-featured').count()) > 0;
	test.skip(hasPosts, '公開の記事があるので、0 件の表示は確かめられない');
	await expect(page.locator('main .empty')).toHaveText('まだ記事はありません。');
	await expect(page.locator('main section')).toHaveCount(0);
});
