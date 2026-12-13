import { describe, expect, it } from 'vitest';
import { tocItems } from './toc';

function heading(depth: number, slug: string, text = slug) {
	return { depth, slug, text };
}

describe('tocItems', () => {
	it('h2 と h3 だけを、本文の順に残す', () => {
		expect(
			tocItems([
				heading(1, 'title'),
				heading(2, 'a'),
				heading(3, 'a-1'),
				heading(4, 'a-1-x'),
				heading(2, 'b'),
				heading(5, 'b-x'),
				heading(6, 'b-y'),
				heading(3, 'b-1'),
			]).map((item) => item.slug),
		).toEqual(['a', 'a-1', 'b', 'b-1']);
	});

	it('リンクに使う slug と、表示する text、深さを返す', () => {
		expect(tocItems([heading(2, 'setup', '準備する')])).toEqual([
			{ depth: 2, slug: 'setup', text: '準備する' },
		]);
	});

	it('id のない見出しは、リンクにできないので除く', () => {
		expect(tocItems([heading(2, ''), heading(3, 'ok')]).map((item) => item.slug)).toEqual(['ok']);
	});

	it('見出しがなければ、空の配列を返す', () => {
		expect(tocItems([])).toEqual([]);
		expect(tocItems([heading(1, 'title'), heading(4, 'deep')])).toEqual([]);
	});
});
