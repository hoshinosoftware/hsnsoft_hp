import { readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { isRasterImage, listFiles } from '../../src/integrations/image-privacy';

// ビルド済みの dist を直接読む(事前に pnpm build が必要)
const DIST = join(import.meta.dirname, '../../dist');

/** EXIF の IFD0 にある、GPS の情報への参照のタグ */
const GPS_IFD_POINTER = 0x8825;

/**
 * 画像の EXIF に GPS の情報があるか。
 * sharp で EXIF の塊を取り出し、TIFF の構造をたどって IFD0 に GPS のタグがあるかを見る。
 */
async function hasGps(input: Buffer): Promise<boolean> {
	const { exif } = await sharp(input).metadata();
	if (!exif) return false;
	// 先頭に "Exif\0\0" が付いていれば飛ばす
	const tiff = exif.subarray(0, 4).toString('latin1') === 'Exif' ? exif.subarray(6) : exif;
	const order = tiff.subarray(0, 2).toString('latin1');
	if (order !== 'II' && order !== 'MM') throw new Error('EXIF の形式が分からない');
	const le = order === 'II';
	const u16 = (at: number) => (le ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
	const u32 = (at: number) => (le ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at));

	const ifd0 = u32(4);
	const count = u16(ifd0);
	for (let i = 0; i < count; i++) {
		if (u16(ifd0 + 2 + i * 12) === GPS_IFD_POINTER) return true;
	}
	return false;
}

test.describe('画像の位置情報', () => {
	test('検査の方法が、GPS の入った画像を見分けられる', async () => {
		// 確認用に、GPS(東京駅の付近)を書き込んだ画像を、JPEG・PNG・WebP で作る
		const base = sharp({ create: { width: 8, height: 8, channels: 3, background: '#888' } });
		const gps = {
			IFD3: {
				GPSLatitudeRef: 'N',
				GPSLatitude: '35/1 40/1 52/1',
				GPSLongitudeRef: 'E',
				GPSLongitude: '139/1 46/1 1/1',
			},
		};
		for (const format of ['jpeg', 'png', 'webp'] as const) {
			const withGps = await base.clone().toFormat(format).withExif(gps).toBuffer();
			expect(await hasGps(withGps), `${format}: GPS あり`).toBe(true);

			// GPS 以外の EXIF だけがある画像は、GPS なしと判定する
			const withoutGps = await base
				.clone()
				.toFormat(format)
				.withExif({ IFD0: { Software: 'test' } })
				.toBuffer();
			expect(await hasGps(withoutGps), `${format}: GPS なし`).toBe(false);
		}
	});

	test('dist の画像に、GPS の情報が残っていない', async () => {
		const images = (await listFiles(DIST)).filter(isRasterImage);
		expect(images.length).toBeGreaterThan(0);

		const leaked: string[] = [];
		for (const file of images) {
			if (await hasGps(await readFile(file))) leaked.push(relative(DIST, file));
		}
		expect(leaked, '位置情報が残っている画像').toEqual([]);
	});
});
