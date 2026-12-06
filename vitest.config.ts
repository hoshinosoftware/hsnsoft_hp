/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';
import astroConfig from './astro.config.mjs';

// astro.config の設定を Vite に反映した状態で単体テストを実行する。
// Vitest は Vite の base を常に "/" に固定し、import.meta.env.BASE_URL もそれに合わせるため、
// astro.config の base を test.env 経由で BASE_URL に渡す。
export default getViteConfig({
	test: {
		include: ['src/**/*.test.ts'],
		env: {
			BASE_URL: astroConfig.base ?? '/',
		},
	},
});
