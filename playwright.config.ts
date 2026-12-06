import { defineConfig, devices } from '@playwright/test';

const PORT = 4321;
const BASE_PATH = '/hsnsoft_hp/';

export default defineConfig({
	testDir: './tests/e2e',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: `http://127.0.0.1:${PORT}${BASE_PATH}`,
		trace: 'on-first-retry',
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	// ビルド済みの dist を preview で配信してテストする(事前に pnpm build が必要)
	webServer: {
		// --ignore-lock: AI エージェントから実行すると Astro が preview を自動でバックグラウンド化し、
		// Playwright が「exited early」で失敗してサーバーが残るため、常にフォアグラウンドで起動する
		command: `pnpm preview --host 127.0.0.1 --port ${PORT} --ignore-lock`,
		url: `http://127.0.0.1:${PORT}${BASE_PATH}`,
		reuseExistingServer: !process.env.CI,
		timeout: 60_000,
	},
});
