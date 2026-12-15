import { execFileSync } from 'node:child_process';

/**
 * テスト用の記事でビルドすると、Astro が .astro/content-assets.mjs(記事の画像の対応表)を、テスト用の記事の内容で
 * 上書きする。.astro/ は設定で分けられず、開発サーバーと共有しているので、そのままだと開発サーバーで本番の記事の
 * 画像が読めなくなる(LocalImageUsedWrongly)。テストの後に、本番の記事で作り直す
 */
export default function globalTeardown() {
	const env = { ...process.env };
	delete env.HSNSOFT_E2E_FIXTURES;
	delete env.HSNSOFT_MAINTENANCE;
	delete env.HSNSOFT_BUILD_DATE;
	execFileSync('pnpm', ['astro', 'sync'], { env, stdio: 'ignore' });
}
