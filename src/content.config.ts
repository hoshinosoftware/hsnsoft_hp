import { defineCollection, reference } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * 記事、連載、タグを読むフォルダ。E2E の記事ページのテストでは、テスト用の記事(tests/fixtures/content/)で
 * ビルドする(playwright.config.ts が HSNSOFT_E2E_FIXTURES=1 を付けてビルドする)。
 */
const CONTENT_ROOT =
	process.env.HSNSOFT_E2E_FIXTURES === '1' ? './tests/fixtures/content' : './src/content';

/** 連載とタグの ID の形(英小文字、数字、ハイフン)。URL に使う */
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID_MESSAGE = 'ID は英小文字、数字、ハイフンだけで書いてください(例: off-grid)';

/** 記事の種類 */
export const POST_KINDS = ['build', 'review', 'column'] as const;

/** 制作記(kind: build)の進み具合 */
export const POST_STATUSES = ['planning', 'in-progress', 'done'] as const;

/**
 * 連載のジャンル。連載の一覧ページは、この順にジャンルの見出しを並べる。
 * ジャンルを足すときは、ここと src/consts.ts の SERIES_GENRE_LABELS に足す
 */
export const SERIES_GENRES = [
	'internet',
	'pc',
	'network',
	'off-grid',
	'column',
	'pr',
	'review',
] as const;

/**
 * 連載。すべての連載を src/content/series.json の 1 つの配列にまとめる。
 * id が、記事の series に書く ID になる(連載の目次の URL /magazine/series/<ID>/ にも使う)。
 */
const series = defineCollection({
	loader: file(`${CONTENT_ROOT}/series.json`),
	schema: ({ image }) =>
		z.object({
			/** 連載の ID。URL に使うので、英小文字、数字、ハイフンだけにする */
			id: z.string().regex(ID_PATTERN, ID_MESSAGE),
			/** 連載の名前 */
			name: z.string(),
			/** 連載の説明 */
			description: z.string(),
			/** ジャンル(SERIES_GENRES のどれか)。連載の一覧ページで、ジャンルごとに分けて並べる */
			genre: z.enum(SERIES_GENRES),
			/**
			 * バナー画像(series.json からの相対パス。例: ./series/off-grid.jpg)。
			 * 画像は src/content/series/ に置く。連載の棚と目次の先頭に出す。
			 * 16:9 で用意する(棚では 16:9 に切り抜いて表示する)
			 */
			cover: image(),
			/**
			 * バナー画像の代替テキスト。連載の棚では連載名を文字で出さないので、
			 * バナーに描いた連載名を必ず含める
			 */
			coverAlt: z.string().min(1),
		}),
});

/**
 * タグ。すべてのタグを src/content/tags.json の 1 つの配列にまとめる。
 * 記事の tags には id を書き、画面には name を出す。タグの URL は /magazine/tags/<ID>/
 */
const tags = defineCollection({
	loader: file(`${CONTENT_ROOT}/tags.json`),
	schema: z.object({
		/** タグの ID。URL に使うので、英小文字、数字、ハイフンだけにする */
		id: z.string().regex(ID_PATTERN, ID_MESSAGE),
		/** 画面に出すタグの名前 */
		name: z.string().min(1),
	}),
});

/**
 * 記事。1 本の記事を 1 つのフォルダにし、画像も同じフォルダに置く。
 * 例: src/content/blog/2026-12-solar-panel/index.md と hero.jpg
 * フォルダ名が URL(/magazine/<フォルダ名>/)になる。
 */
const blog = defineCollection({
	loader: glob({ base: `${CONTENT_ROOT}/blog`, pattern: '**/index.{md,mdx}' }),
	schema: ({ image }) =>
		z
			.object({
				title: z.string(),
				/** リード文。一覧と記事の冒頭、meta description に使う */
				description: z.string(),
				pubDate: z.coerce.date(),
				updatedDate: z.coerce.date().optional(),
				/** アイキャッチ画像(index.md からの相対パス) */
				heroImage: image(),
				/** アイキャッチ画像の代替テキスト */
				heroAlt: z.string().min(1),
				kind: z.enum(POST_KINDS),
				/** 連載の ID(src/content/series.json の id)。存在しない ID はビルドエラー */
				series: reference('series').optional(),
				/** 連載の中での順番(1 から) */
				seriesOrder: z.number().int().positive().optional(),
				status: z.enum(POST_STATUSES).optional(),
				/** タグの ID(src/content/tags.json の id)。存在しない ID はビルドエラー */
				tags: z.array(z.string()).default([]),
				/** 特集の記事。今は一覧に使っていない(特集を始めるときのために残している) */
				featured: z.boolean().default(false),
				/** 読んでほしい記事(ピックアップ)。トップの「ピックアップ」タブに出す */
				recommended: z.boolean().default(false),
				/** true にすると本番のビルドに出さない(開発サーバーでは表示する) */
				draft: z.boolean().default(false),
				/** 広告・PR を含む記事 */
				sponsored: z.boolean().default(false),
			})
			.superRefine((data, ctx) => {
				if (data.series && data.seriesOrder === undefined) {
					ctx.addIssue({
						code: 'custom',
						path: ['seriesOrder'],
						message: 'series を書いたときは seriesOrder も書いてください',
					});
				}
				if (!data.series && data.seriesOrder !== undefined) {
					ctx.addIssue({
						code: 'custom',
						path: ['seriesOrder'],
						message: 'seriesOrder は series とあわせて書いてください',
					});
				}
				if (data.kind === 'build' && data.status === undefined) {
					ctx.addIssue({
						code: 'custom',
						path: ['status'],
						message: 'kind が build のときは status(planning / in-progress / done)を書いてください',
					});
				}
			}),
});

export const collections = { blog, series, tags };
