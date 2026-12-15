import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FIXTURES_PUBLIC_DIR } from '../integrations/fixtures-public';

/** 配信するファイルを探す。テスト用の記事でビルドするときは、テストだけで配信するファイルも探す */
export function findPublicFile(path: string): string | undefined {
	const dirs = [
		'public',
		...(process.env.HSNSOFT_E2E_FIXTURES === '1' ? [FIXTURES_PUBLIC_DIR] : []),
	];
	return dirs.map((dir) => resolve(dir, `.${path}`)).find((file) => existsSync(file));
}

/** PNG の大きさ(ピクセル)。ヘッダーの IHDR から読む */
export function pngSize(file: string): { width: number; height: number } {
	const bytes = readFileSync(file);
	if (bytes.toString('latin1', 12, 16) !== 'IHDR') throw new Error(`PNG ではありません: ${file}`);
	return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}
