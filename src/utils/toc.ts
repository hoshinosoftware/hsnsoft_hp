import type { MarkdownHeading } from 'astro';

/** 目次に載せる見出しの深さ。h1 は記事のタイトルなので含めない */
const TOC_DEPTHS = new Set([2, 3]);

export type TocItem = Pick<MarkdownHeading, 'depth' | 'slug' | 'text'>;

/**
 * render() が返す本文の見出しから、目次に載せるものだけを選ぶ。
 * 「このメディアについて」や関連記事の見出しは本文の外にあるので、ここには来ない
 */
export function tocItems(headings: readonly MarkdownHeading[]): TocItem[] {
	return headings
		.filter((heading) => TOC_DEPTHS.has(heading.depth) && heading.slug !== '')
		.map(({ depth, slug, text }) => ({ depth, slug, text }));
}
