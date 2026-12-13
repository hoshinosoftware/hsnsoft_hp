import { describe, expect, it, vi } from 'vitest';

vi.mock('astro:content', () => ({ getCollection: vi.fn() }));

import {
	getAllTags,
	getRecommendedPosts,
	getSeriesShelf,
	getTagPosts,
	seriesPath,
	tagPath,
} from './posts';

type TestPost = {
	id: string;
	data: {
		pubDate: Date;
		draft: boolean;
		recommended: boolean;
		status?: string;
		series?: { id: string };
		seriesOrder?: number;
		tags: string[];
	};
};

function post(
	id: string,
	pubDate: string,
	options: {
		recommended?: boolean;
		status?: string;
		series?: string;
		seriesOrder?: number;
		tags?: string[];
	} = {},
): TestPost {
	return {
		id,
		data: {
			pubDate: new Date(pubDate),
			draft: false,
			recommended: options.recommended ?? false,
			status: options.status,
			series: options.series ? { id: options.series } : undefined,
			seriesOrder: options.seriesOrder,
			tags: options.tags ?? [],
		},
	};
}

describe('getRecommendedPosts(バックナンバータブ)', () => {
	it('recommended: true の記事だけを、新しい順に返す', () => {
		const posts = [
			post('old-pick', '2025-01-01', { recommended: true }),
			post('normal', '2026-03-01'),
			post('new-pick', '2026-01-01', { recommended: true }),
		];
		expect(getRecommendedPosts(posts).map((p) => p.id)).toEqual(['new-pick', 'old-pick']);
	});

	it('おすすめの記事がなければ空(タブを出さない)', () => {
		expect(getRecommendedPosts([post('a', '2026-01-01')])).toEqual([]);
	});
});

describe('getSeriesShelf', () => {
	const seriesList = [{ id: 'old-series' }, { id: 'new-series' }, { id: 'empty-series' }];
	const posts = [
		// 公開日の順番と seriesOrder の順番を変えておく
		post('o-2', '2026-01-10', { series: 'old-series', seriesOrder: 2, status: 'done' }),
		post('o-1', '2026-01-20', { series: 'old-series', seriesOrder: 1, status: 'planning' }),
		post('n-1', '2026-02-01', { series: 'new-series', seriesOrder: 1, status: 'in-progress' }),
		post('single', '2026-03-01'),
	];

	it('連載ごとに、記事数、第 1 回、最新の回(seriesOrder がいちばん大きい回)を返す', () => {
		const shelf = getSeriesShelf(posts, seriesList);
		const old = shelf.find((item) => item.series.id === 'old-series');
		expect(old?.count).toBe(2);
		expect(old?.first.id).toBe('o-1');
		expect(old?.latest.id).toBe('o-2');
		expect(old?.latest.data.status).toBe('done');
	});

	it('いちばん新しく公開された回が新しい連載から並べる', () => {
		expect(getSeriesShelf(posts, seriesList).map((item) => item.series.id)).toEqual([
			'new-series',
			'old-series',
		]);
	});

	it('表示する記事のない連載は出さない', () => {
		expect(getSeriesShelf(posts, seriesList).map((item) => item.series.id)).not.toContain(
			'empty-series',
		);
		expect(getSeriesShelf([], seriesList)).toEqual([]);
	});
});

describe('タグ', () => {
	const posts = [
		post('a', '2026-01-01', { tags: ['solar', 'diy'] }),
		post('b', '2026-02-01', { tags: ['solar'] }),
		post('c', '2026-03-01'),
	];

	it('getAllTags は、重複を除いて名前の順に返す', () => {
		expect(getAllTags(posts)).toEqual(['diy', 'solar']);
	});

	it('getTagPosts は、そのタグの記事だけを新しい順に返す', () => {
		expect(getTagPosts(posts, 'solar').map((p) => p.id)).toEqual(['b', 'a']);
		expect(getTagPosts(posts, 'none')).toEqual([]);
	});
});

describe('URL', () => {
	it('タグの URL は、日本語や空白をエンコードする', () => {
		expect(tagPath('solar')).toBe('/magazine/tags/solar/');
		expect(tagPath('ソーラー')).toBe('/magazine/tags/%E3%82%BD%E3%83%BC%E3%83%A9%E3%83%BC/');
		expect(tagPath('a b')).toBe('/magazine/tags/a%20b/');
	});

	it('連載の URL は、連載の ID を使う', () => {
		expect(seriesPath('off-grid')).toBe('/magazine/series/off-grid/');
	});
});
