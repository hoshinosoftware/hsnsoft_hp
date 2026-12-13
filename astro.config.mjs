// @ts-check

import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';
import pkg from './package.json' with { type: 'json' };
import { imagePrivacy } from './src/integrations/image-privacy';
import { maintenanceMode, MAINTENANCE_PAGE_DIR } from './src/integrations/maintenance';
import { isMaintenanceMode, MAINTENANCE_ENV } from './src/utils/maintenance';

// E2E の記事ページのテスト用に、テスト用の記事でビルドするとき(src/content.config.ts)。
// 本番の dist と混ざらないように、出力先を分ける
const e2eFixtures = process.env.HSNSOFT_E2E_FIXTURES === '1';

// メンテナンスモード。package.json の config.maintenance を true にするか、環境変数 HSNSOFT_MAINTENANCE=1 を
// 付けてビルドすると、すべてのページをメンテナンス画面にする(src/integrations/maintenance.ts)
const maintenance = isMaintenanceMode(process.env[MAINTENANCE_ENV], pkg.config);

// https://astro.build/config
export default defineConfig({
	site: 'https://hsnsoft.io',
	// マガジンはサイトのトップ(/)に置いた。前の一覧の URL(/blog/、/magazine/)を開いた人を、トップへ移す
	redirects: {
		'/blog': '/',
		'/magazine': '/',
	},
	// メンテナンス画面の E2E テスト用のビルドは、dist の下の別のフォルダに出す(tests/e2e/maintenance.spec.ts)
	outDir: e2eFixtures ? (maintenance ? './dist/maintenance-e2e' : './dist-e2e') : './dist',
	// imagePrivacy: 公開する画像から位置情報を取り除く(src/integrations/image-privacy.ts)
	// maintenanceMode: メンテナンスモードのとき、すべての HTML をメンテナンス画面にする
	integrations: [
		mdx(),
		// メンテナンス画面のページ(/maintenance/)は公開しないので、サイトマップに載せない
		sitemap({ filter: (page) => !page.endsWith(`/${MAINTENANCE_PAGE_DIR}/`) }),
		imagePrivacy(),
		maintenanceMode(maintenance),
	],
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
