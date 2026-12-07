// @ts-check

import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';
import { imagePrivacy } from './src/integrations/image-privacy';

// https://astro.build/config
export default defineConfig({
	site: 'https://hsnsoft.io',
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
