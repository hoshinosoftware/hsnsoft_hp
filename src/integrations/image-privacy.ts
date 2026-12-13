import { readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import sharp from 'sharp';

export const RASTER_IMAGE_EXTENSIONS = new Set([
	'.jpg',
	'.jpeg',
	'.png',
	'.webp',
	'.avif',
	'.tif',
	'.tiff',
]);

const TEXT_EXTENSIONS = new Set(['.html', '.xml', '.css', '.js', '.mjs', '.json', '.txt']);

export async function listFiles(dir: string): Promise<string[]> {
	const entries = await readdir(dir, { withFileTypes: true, recursive: true });
	return entries.filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name));
}

export function isRasterImage(file: string): boolean {
	return RASTER_IMAGE_EXTENSIONS.has(extname(file).toLowerCase());
}

/**
 * Astro は、変換に使わなかった元の画像(draft の記事の画像など)を、EXIF を残したまま dist/_astro/ にコピーする。
 * そのため、ビルドの後で、どのページからも参照されていない画像を消し、残った画像のメタデータを取り除く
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
