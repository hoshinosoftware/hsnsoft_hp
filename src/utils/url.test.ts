import { afterEach, describe, expect, it, vi } from 'vitest';
import { withBase } from './url';

describe('withBase', () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it('ルート公開なので BASE_URL は /', () => {
		expect(import.meta.env.BASE_URL).toBe('/');
	});

	describe('base が / のとき', () => {
		it.each([
			['/', '/'],
			['/blog', '/blog'],
			['/blog/first-post/', '/blog/first-post/'],
			['/rss.xml', '/rss.xml'],
		])('%s をそのまま返す', (path, expected) => {
			expect(withBase(path)).toBe(expected);
		});

		it('スラッシュが重複しない', () => {
			expect(withBase('/blog')).not.toMatch(/^\/\//);
		});
	});

	describe('base がサブパスのとき(将来サブパスで公開する場合の保険)', () => {
		it('BASE_URL が末尾スラッシュ付きでもスラッシュが重複しない', () => {
			vi.stubEnv('BASE_URL', '/sub/');
			expect(withBase('/blog')).toBe('/sub/blog');
		});

		it('BASE_URL が末尾スラッシュなしでも同じ結果になる', () => {
			vi.stubEnv('BASE_URL', '/sub');
			expect(withBase('/blog')).toBe('/sub/blog');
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
