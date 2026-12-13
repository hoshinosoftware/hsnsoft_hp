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
	// マガジンはサイトのトップ(/)に置いた。前の一覧の URL(/blog/、/magazine/)を開いた人を、トップへ移す
	redirects: {
		'/blog': '/',
		'/magazine': '/',
	},
	outDir: e2eFixtures ? './dist-e2e' : './dist',
	// imagePrivacy: 公開する画像から位置情報を取り除く(src/integrations/image-privacy.ts)
	integrations: [mdx(), sitemap(), imagePrivacy()],
	// Google Fonts をビルド時にダウンロードして自サイトから配信する(外部への接続なし)
	fonts: [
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
