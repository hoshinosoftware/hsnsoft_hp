import { defineConfig, devices } from '@playwright/test';

// 開発サーバー(既定 4321)と重ならないポートにする。重なると、ローカルでは起動中の開発サーバーを
// 再利用してしまい、draft の記事が見えるなど、本番と違う状態をテストすることになる
const PORT = 4331;
/** テスト用の記事でビルドしたサイト(dist-e2e)を配信するポート */
const FIXTURES_PORT = 4332;
/** メンテナンスモードでビルドしたサイト(dist/maintenance-e2e)を配信するポート */
const MAINTENANCE_PORT = 4333;
const BASE_PATH = '/';
/**
 * テスト用の記事でビルドするときの今日の日付(src/utils/pgp.ts)。OpenPGP 鍵の現行・期限切れ・次期の表示が、
 * テストを実行する日によって変わらないようにする(テスト用の鍵は tests/fixtures/content/pgp-keys.json)
 */
const FIXTURES_BUILD_DATE = '2026-06-01';

/** 記事ページと一覧のテスト。本番の記事は増減するので、テスト用の記事(tests/fixtures/content/)で確かめる */
const ARTICLE_SPEC = /(article|magazine)\.spec\.ts$/;
/** メンテナンス画面のテスト。メンテナンスモードでビルドしたサイトで確かめる */
const MAINTENANCE_SPEC = /maintenance\.spec\.ts$/;

export default defineConfig({
	testDir: './tests/e2e',
	// テスト用の記事のビルドで上書きされた .astro/ を、本番の記事で作り直す(開発サーバーと共有しているため)
	globalTeardown: './tests/e2e/global-teardown.ts',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		trace: 'on-first-retry',
	},
	projects: [
		{
			name: 'chromium',
			testIgnore: [ARTICLE_SPEC, MAINTENANCE_SPEC],
			use: { ...devices['Desktop Chrome'], baseURL: `http://127.0.0.1:${PORT}${BASE_PATH}` },
		},
		{
			name: 'article',
			testMatch: ARTICLE_SPEC,
			use: {
				...devices['Desktop Chrome'],
				baseURL: `http://127.0.0.1:${FIXTURES_PORT}${BASE_PATH}`,
			},
		},
		{
			name: 'maintenance',
			testMatch: MAINTENANCE_SPEC,
			use: {
				...devices['Desktop Chrome'],
				baseURL: `http://127.0.0.1:${MAINTENANCE_PORT}${BASE_PATH}`,
			},
		},
	],
	webServer: [
		// ビルド済みの dist を preview で配信してテストする(事前に pnpm build が必要)
		{
			// --ignore-lock: AI エージェントから実行すると Astro が preview を自動でバックグラウンド化し、
			// Playwright が「exited early」で失敗してサーバーが残るため、常にフォアグラウンドで起動する
			command: `pnpm preview --host 127.0.0.1 --port ${PORT} --ignore-lock`,
			url: `http://127.0.0.1:${PORT}${BASE_PATH}`,
			reuseExistingServer: !process.env.CI,
			timeout: 60_000,
		},
		// テスト用の記事で dist-e2e にビルドし、配信する(astro.config.mjs、src/content.config.ts)
		{
			command: `pnpm astro build && pnpm preview --host 127.0.0.1 --port ${FIXTURES_PORT} --ignore-lock`,
			env: { HSNSOFT_E2E_FIXTURES: '1', HSNSOFT_BUILD_DATE: FIXTURES_BUILD_DATE },
			url: `http://127.0.0.1:${FIXTURES_PORT}${BASE_PATH}`,
			// 古いビルドを配信し続けないように、毎回ビルドし直す
			reuseExistingServer: false,
			timeout: 180_000,
		},
		// テスト用の記事を、メンテナンスモードで dist/maintenance-e2e にビルドし、配信する(astro.config.mjs)
		{
			command: `pnpm astro build && pnpm preview --host 127.0.0.1 --port ${MAINTENANCE_PORT} --ignore-lock`,
			env: {
				HSNSOFT_E2E_FIXTURES: '1',
				HSNSOFT_MAINTENANCE: '1',
				HSNSOFT_BUILD_DATE: FIXTURES_BUILD_DATE,
			},
			url: `http://127.0.0.1:${MAINTENANCE_PORT}${BASE_PATH}`,
			reuseExistingServer: false,
			timeout: 180_000,
		},
	],
});
