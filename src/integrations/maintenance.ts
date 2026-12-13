import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { listFiles } from './image-privacy';

/** メンテナンス画面のページ(src/pages/maintenance.astro)の出力先(出力先のフォルダからの相対パス) */
export const MAINTENANCE_PAGE_DIR = 'maintenance';

/**
 * メンテナンスモード。ビルドの後で、出力先のすべての HTML(記事、連載、タグ、404 など)を、
 * メンテナンス画面の HTML で置き換える。RSS や robots.txt など、HTML でないファイルはそのまま残す。
 * どちらのモードでも、メンテナンス画面のページ(/maintenance/)そのものは出力先から消す
 */
export function maintenanceMode(enabled: boolean): AstroIntegration {
	return {
		name: 'hsnsoft-maintenance-mode',
		hooks: {
			'astro:build:done': async ({ dir, logger }) => {
				const root = fileURLToPath(dir);
				const pageDir = join(root, MAINTENANCE_PAGE_DIR);
				const html = await readFile(join(pageDir, 'index.html'), 'utf8');
				await rm(pageDir, { recursive: true });
				if (!enabled) return;

				const pages = (await listFiles(root)).filter((file) => file.endsWith('.html'));
				await Promise.all(pages.map((file) => writeFile(file, html, 'utf8')));
				logger.warn(
					`メンテナンスモードでビルドしました。${pages.length} 個の HTML を、メンテナンス画面にしました`,
				);
			},
		},
	};
}
