// ビルド後に dist/.well-known/security.txt を生成する
// Expires は実行日時の 330 日後(ISO 8601 の UTC)
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXPIRES_IN_DAYS = 330;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outFile = resolve(root, 'dist/.well-known/security.txt');

const expires = new Date(Date.now() + EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000).toISOString();

const content = [
	'Contact: https://github.com/hoshinosoftware/hsnsoft_hp/security/advisories/new',
	`Expires: ${expires}`,
	'Preferred-Languages: ja, en',
	'Canonical: https://hsnsoft.io/.well-known/security.txt',
	'',
].join('\n');

await mkdir(dirname(outFile), { recursive: true });
await writeFile(outFile, content, 'utf8');
console.log(`security.txt を生成しました: ${outFile} (Expires: ${expires})`);
