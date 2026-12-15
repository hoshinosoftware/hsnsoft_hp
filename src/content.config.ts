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

/**
 * 署名に使う OpenPGP 鍵(1 年に 1 つ)。ID は鍵の年で、公開鍵は public/pgp/hsnsoft_<年>_pgp.asc に置く。
 * 期限が切れた鍵も、過去の zip を検証するために消さない
 */
const pgpKeys = defineCollection({
	loader: file(`${CONTENT_ROOT}/pgp-keys.json`),
	schema: z
		.object({
			id: z.string().regex(/^\d{4}$/, 'ID は鍵の年(4 桁)にしてください(例: 2027)'),
			fingerprint: z
				.string()
				.regex(
					/^[0-9A-F]{40}$/,
					'フィンガープリントは空白なしの 40 桁の大文字の 16 進数で書いてください',
				),
			/** 主鍵と副鍵のアルゴリズム(例: EdDSA Ed25519(署名用)、ECDH Curve25519(暗号用の副鍵)) */
			keyType: z.string().min(1),
			/** 鍵に入っているユーザー ID(名前 <メールアドレス>) */
			userId: z.string().min(1),
			/** 日本時間のこの日の終わりまで有効 */
			expires: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '有効期限は YYYY-MM-DD で書いてください'),
		})
		.superRefine((data, ctx) => {
			if (!data.expires.startsWith(`${data.id}-`)) {
				ctx.addIssue({
					code: 'custom',
					path: ['expires'],
					message: '有効期限は、その鍵の年の中の日付にしてください(現行の鍵を年で決めるため)',
				});
			}
		}),
});

export const collections = { blog, series, tags, pgpKeys };
