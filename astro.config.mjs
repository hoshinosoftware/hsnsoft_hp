// @ts-check

import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';
import { imagePrivacy } from './src/integrations/image-privacy';

// E2E の記事ページのテスト用に、テスト用の記事でビルドするとき(src/content.config.ts)。
// 本番の dist と混ざらないように、出力先を分ける
const e2eFixtures = process.env.HSNSOFT_E2E_FIXTURES === '1';

// https://astro.build/config
export default defineConfig({
	site: 'https://hsnsoft.io',
	// ブログはマガジンに名前を変えた。前の URL(/blog/)を開いた人を、マガジンのトップへ移す
	redirects: {
		'/blog': '/magazine/',
	},
	outDir: e2eFixtures ? './dist-e2e' : './dist',
	// imagePrivacy: 公開する画像から位置情報を取り除く(src/integrations/image-privacy.ts)
	integrations: [mdx(), sitemap(), imagePrivacy()],
	// Google Fonts をビルド時にダウンロードして自サイトから配信する(外部への接続なし)
	fonts: [
		{
			// トップページ・LP の英字
			provider: fontProviders.google(),
			name: 'Outfit',
			cssVariable: '--font-outfit',
			weights: ['100 900'],
			styles: ['normal'],
			subsets: ['latin'],
			// 日本語の文字は var(--font-zenkaku) に任せるため、ここでは sans-serif などの代替を付けない
			fallbacks: [],
		},
		{
			// トップページ・LP の日本語
			provider: fontProviders.google(),
			name: 'Zen Kaku Gothic New',
			cssVariable: '--font-zenkaku',
			weights: [400, 700],
			styles: ['normal'],
			subsets: ['japanese', 'latin'],
			fallbacks: ['sans-serif'],
		},
		{
			// ブログ本文
			provider: fontProviders.google(),
			name: 'BIZ UDGothic',
			cssVariable: '--font-biz-udgothic',
			weights: [400, 700],
			styles: ['normal'],
			subsets: ['japanese', 'latin'],
			fallbacks: ['sans-serif'],
		},
	],
});
