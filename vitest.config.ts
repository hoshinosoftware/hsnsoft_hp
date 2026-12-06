/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// astro.config の設定を Vite に反映した状態で単体テストを実行する。
// サイトはルート (base '/') で公開するので、import.meta.env.BASE_URL は Vitest 既定の '/' のままでよい。
export default getViteConfig({
	test: {
		include: ['src/**/*.test.ts'],
	},
});
