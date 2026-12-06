import { afterEach, describe, expect, it, vi } from 'vitest';
import { withBase } from './url';

describe('withBase', () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it('astro.config の base (/hsnsoft_hp) が BASE_URL に反映されている', () => {
		expect(import.meta.env.BASE_URL).toMatch(/^\/hsnsoft_hp\/?$/);
	});

	describe('先頭がスラッシュのパス', () => {
		it.each([
			['/', '/hsnsoft_hp/'],
			['/blog', '/hsnsoft_hp/blog'],
			['/blog/first-post/', '/hsnsoft_hp/blog/first-post/'],
			['/favicon.svg', '/hsnsoft_hp/favicon.svg'],
		])('%s に base を付ける', (path, expected) => {
			expect(withBase(path)).toBe(expected);
		});

		it('BASE_URL が末尾スラッシュ付きでもスラッシュが重複しない', () => {
			vi.stubEnv('BASE_URL', '/hsnsoft_hp/');
			expect(withBase('/blog')).toBe('/hsnsoft_hp/blog');
		});

		it('BASE_URL が末尾スラッシュなしでも同じ結果になる', () => {
			vi.stubEnv('BASE_URL', '/hsnsoft_hp');
			expect(withBase('/blog')).toBe('/hsnsoft_hp/blog');
		});
	});

	describe('先頭がスラッシュでないパス', () => {
		it.each(['blog', 'blog/first-post/', '#', '#section', 'https://example.com/', 'mailto:a@b.c'])(
			'%s はそのまま返す',
			(path) => {
				expect(withBase(path)).toBe(path);
			},
		);
	});
});
