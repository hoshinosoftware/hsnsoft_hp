import { readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import sharp from 'sharp';

/** 位置情報(EXIF)を持ちうる画像の拡張子 */
export const RASTER_IMAGE_EXTENSIONS = new Set([
	'.jpg',
	'.jpeg',
	'.png',
	'.webp',
	'.avif',
	'.tif',
	'.tiff',
]);

/** 画像への参照を探す、テキストのファイルの拡張子 */
const TEXT_EXTENSIONS = new Set(['.html', '.xml', '.css', '.js', '.mjs', '.json', '.txt']);

export async function listFiles(dir: string): Promise<string[]> {
	const entries = await readdir(dir, { withFileTypes: true, recursive: true });
	return entries.filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name));
}

export function isRasterImage(file: string): boolean {
	return RASTER_IMAGE_EXTENSIONS.has(extname(file).toLowerCase());
}

/**
 * ビルドの後で、公開する画像から位置情報を取り除く。
 *
 * Astro は、記事の画像を変換するときは EXIF を消すが、変換に使わなかった元の画像
 * (draft の記事の画像、どのページでも使っていない画像)は、EXIF を残したまま
 * dist/_astro/ にコピーする。そこで次の 2 つを行う。
 *
 * 1. dist/_astro/ の画像のうち、どのページからも参照されていないものを消す
 *    (draft の記事の画像が公開されるのも防ぐ)
 * 2. 残った画像に EXIF などのメタデータがあれば、取り除いて書き直す
 *
 * 結果は tests/e2e/image-privacy.spec.ts で確かめる。
 */
export function imagePrivacy(): AstroIntegration {
	return {
		name: 'image-privacy',
		hooks: {
			'astro:build:done': async ({ dir, logger }) => {
				const distDir = fileURLToPath(dir);
				const files = await listFiles(distDir);

				const texts = await Promise.all(
					files
						.filter((f) => TEXT_EXTENSIONS.has(extname(f).toLowerCase()))
						.map((f) => readFile(f, 'utf8')),
				);
				const corpus = texts.join('\n');

				const assetsDir = join(distDir, '_astro');
				for (const file of files.filter(isRasterImage)) {
					const name = relative(distDir, file);
					if (file.startsWith(assetsDir) && !corpus.includes(relative(assetsDir, file))) {
						await unlink(file);
						logger.info(`参照されていない画像を消しました: ${name}`);
						continue;
					}
					const input = await readFile(file);
					const meta = await sharp(input).metadata();
					if (meta.exif || meta.xmp || meta.iptc) {
						// rotate() で EXIF の向きを画素に反映してから、メタデータを付けずに書き直す
						const output = await sharp(input).rotate().toBuffer();
						await writeFile(file, output);
						logger.info(`画像のメタデータを取り除きました: ${name}`);
					}
				}
			},
		},
	};
}
