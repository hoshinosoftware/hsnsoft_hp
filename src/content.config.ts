import { defineCollection, reference } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** 本番の記事は増減するので、E2E のテストでは、テスト用の記事(tests/fixtures/content/)でビルドする */
const CONTENT_ROOT =
	process.env.HSNSOFT_E2E_FIXTURES === '1' ? './tests/fixtures/content' : './src/content';

/** 連載とタグの ID は URL に使うので、英小文字、数字、ハイフンだけにする */
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID_MESSAGE = 'ID は英小文字、数字、ハイフンだけで書いてください(例: off-grid)';

export const POST_KINDS = ['build', 'review', 'column'] as const;

export const POST_STATUSES = ['planning', 'in-progress', 'done'] as const;

const series = defineCollection({
	loader: file(`${CONTENT_ROOT}/series.json`),
	schema: ({ image }) =>
		z.object({
			id: z.string().regex(ID_PATTERN, ID_MESSAGE),
			name: z.string(),
			description: z.string(),
			/** 16:9 で用意する(棚では 16:9 に切り抜いて表示する) */
			cover: image(),
			/**
			 * バナー画像の代替テキスト。連載の棚では連載名を文字で出さないので、
			 * バナーに描いた連載名を必ず含める
			 */
			coverAlt: z.string().min(1),
		}),
});

const tags = defineCollection({
	loader: file(`${CONTENT_ROOT}/tags.json`),
	schema: z.object({
		id: z.string().regex(ID_PATTERN, ID_MESSAGE),
		name: z.string().min(1),
	}),
});

const blog = defineCollection({
	loader: glob({ base: `${CONTENT_ROOT}/blog`, pattern: '**/index.{md,mdx}' }),
	schema: ({ image }) =>
		z
			.object({
				title: z.string(),
				description: z.string(),
				pubDate: z.coerce.date(),
				updatedDate: z.coerce.date().optional(),
				heroImage: image(),
				heroAlt: z.string().min(1),
				kind: z.enum(POST_KINDS),
				series: reference('series').optional(),
				seriesOrder: z.number().int().positive().optional(),
				status: z.enum(POST_STATUSES).optional(),
				tags: z.array(z.string()).default([]),
				/** 特集の記事。今は一覧に使っていない(特集を始めるときのために残している) */
				featured: z.boolean().default(false),
				recommended: z.boolean().default(false),
				draft: z.boolean().default(false),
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
