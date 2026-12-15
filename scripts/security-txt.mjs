// ビルド後に dist/.well-known/security.txt を生成する
// Expires は実行日時の 330 日後(ISO 8601 の UTC)。ただし、現行の OpenPGP 鍵の期限より後にはしない
// (Encryption に期限切れの鍵を載せたままにしないため)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXPIRES_IN_DAYS = 330;
const SITE = 'https://hsnsoft.io';
// src/utils/pgp.ts と同じ環境変数と判定。鍵の情報も同じファイル(src/content/pgp-keys.json)から読む
const BUILD_DATE_ENV = 'HSNSOFT_BUILD_DATE';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outFile = resolve(root, 'dist/.well-known/security.txt');

const today =
	process.env[BUILD_DATE_ENV] ||
	new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
const keys = JSON.parse(await readFile(resolve(root, 'src/content/pgp-keys.json'), 'utf8'));
const currentKey = keys.find((key) => key.id === today.slice(0, 4) && key.expires >= today);
if (!currentKey) {
	throw new Error(
		`今年(${today.slice(0, 4)}年)の有効な OpenPGP 鍵が src/content/pgp-keys.json にありません`,
	);
}

const keyExpiresAt = new Date(`${currentKey.expires}T23:59:59+09:00`);
const expires = new Date(
	Math.min(Date.now() + EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000, keyExpiresAt.getTime()),
).toISOString();

const content = [
	'Contact: https://github.com/hoshinosoftware/hsnsoft_hp/security/advisories/new',
	`Expires: ${expires}`,
	`Encryption: ${SITE}/pgp/hsnsoft_${currentKey.id}_pgp.asc`,
	`# OpenPGP keys of all years: ${SITE}/security/pgp/`,
	'Preferred-Languages: ja, en',
	`Canonical: ${SITE}/.well-known/security.txt`,
	'',
].join('\n');

await mkdir(dirname(outFile), { recursive: true });
await writeFile(outFile, content, 'utf8');
console.log(`security.txt を生成しました: ${outFile} (Expires: ${expires})`);
