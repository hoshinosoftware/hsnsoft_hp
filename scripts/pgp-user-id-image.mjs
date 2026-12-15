// 鍵のユーザー ID(名前 <メールアドレス>)を画像にする。メールアドレスを機械に集められにくくするため、
// サイトには文字ではなく画像で載せる(IPA の PGP 公開鍵のページと同じやり方)。
// 新しい鍵を src/content/pgp-keys.json に足したら、実行して、できた画像をコミットする。
//
//   node scripts/pgp-user-id-image.mjs 2027
//   node scripts/pgp-user-id-image.mjs 2025 --keys tests/fixtures/content/pgp-keys.json --out tests/fixtures/public/pgp
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		keys: { type: 'string', default: 'src/content/pgp-keys.json' },
		out: { type: 'string', default: 'public/pgp' },
	},
});
const year = positionals[0];
if (!/^\d{4}$/.test(year ?? '')) {
	throw new Error('鍵の年を指定してください(例: node scripts/pgp-user-id-image.mjs 2027)');
}

const keys = JSON.parse(await readFile(resolve(root, values.keys), 'utf8'));
const key = keys.find((k) => k.id === year);
if (!key) throw new Error(`${year}年の鍵が ${values.keys} にありません`);

const outFile = resolve(root, values.out, `hsnsoft_${year}_uid.png`);
await mkdir(dirname(outFile), { recursive: true });

// 文字の色と大きさは、鍵のボックスの本文(src/components/PgpKeyCard.astro)にそろえる。高解像度の画面でもぼやけないように 2 倍で描く
const browser = await chromium.launch();
try {
	const page = await browser.newPage({ deviceScaleFactor: 2 });
	await page.setContent(
		'<span id="uid" style="display:inline-block;padding:0 1px;font:15px/1.5 monospace;color:#1f2328;white-space:nowrap"></span>',
	);
	await page.locator('#uid').evaluate((el, text) => (el.textContent = text), key.userId);
	await page.locator('#uid').screenshot({ path: outFile, omitBackground: true });
} finally {
	await browser.close();
}
console.log(`画像を作りました: ${outFile}`);
