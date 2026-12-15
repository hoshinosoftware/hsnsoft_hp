import { createReadStream } from 'node:fs';
import { cp, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

/**
 * テスト用の記事でビルドするときだけ配信するファイル(テスト用の zip と署名など)。
 * public/ に置くと本番にも出てしまうので分け、public/ のファイルに重ねて配信する
 */
export const FIXTURES_PUBLIC_DIR = 'tests/fixtures/public';

const CONTENT_TYPES: Record<string, string> = {
	'.zip': 'application/zip',
	'.asc': 'text/plain; charset=utf-8',
	'.txt': 'text/plain; charset=utf-8',
};

export function fixturesPublic(enabled: boolean): AstroIntegration {
	return {
		name: 'hsnsoft-fixtures-public',
		hooks: enabled
			? {
					'astro:server:setup': ({ server }) => {
						const root = resolve(FIXTURES_PUBLIC_DIR);
						const base = server.config.base.replace(/\/+$/, '');
						server.middlewares.use(async (req, res, next) => {
							const pathname = decodeURIComponent((req.url ?? '').split('?')[0]);
							if (!pathname.startsWith(`${base}/`)) return next();
							const file = resolve(root, `.${pathname.slice(base.length)}`);
							if (!file.startsWith(root + sep)) return next();
							const info = await stat(file).catch(() => undefined);
							if (!info?.isFile()) return next();
							res.setHeader(
								'Content-Type',
								CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
							);
							createReadStream(file).pipe(res);
						});
					},
					'astro:build:done': async ({ dir }) => {
						await cp(resolve(FIXTURES_PUBLIC_DIR), fileURLToPath(dir), { recursive: true });
					},
				}
			: {},
	};
}
