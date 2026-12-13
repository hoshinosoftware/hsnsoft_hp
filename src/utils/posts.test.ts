import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getCollection } = vi.hoisted(() => ({ getCollection: vi.fn() }));
vi.mock('astro:content', () => ({ getCollection }));

import {
	assertSeriesExist,
	assertTagsExist,
	getPosts,
	getRelatedPosts,
	getSeriesNeighbors,
	getSeriesPosts,
	isVisible,
	sortByNewest,
	tagName,
} from './posts';

type TestPost = {
	id: string;
	data: {
		pubDate: Date;
		draft: boolean;
		series?: { id: string; collection: 'series' };
		seriesOrder?: number;
		tags: string[];
	};
};

function post(
	id: string,
	pubDate: string,
	options: { draft?: boolean; series?: string; seriesOrder?: number; tags?: string[] } = {},
): TestPost {
	return {
		id,
		data: {
			pubDate: new Date(pubDate),
			draft: options.draft ?? false,
			series: options.series ? { id: options.series, collection: 'series' } : undefined,
			seriesOrder: options.seriesOrder,
			tags: options.tags ?? [],
		},
	};
}

describe('isVisible', () => {
	it('公開の記事は、本番でも開発でも表示する', () => {
		expect(isVisible(post('a', '2026-01-01'), false)).toBe(true);
		expect(isVisible(post('a', '2026-01-01'), true)).toBe(true);
	});

	it('draft の記事は、本番では出さず、開発では表示する', () => {
		const draft = post('a', '2026-01-01', { draft: true });
		expect(isVisible(draft, false)).toBe(false);
		expect(isVisible(draft, true)).toBe(true);
	});
});

describe('sortByNewest', () => {
	it('公開日の新しい順に並べる', () => {
		const posts = [post('old', '2026-01-01'), post('new', '2026-03-01'), post('mid', '2026-02-01')];
		expect(sortByNewest(posts).map((p) => p.id)).toEqual(['new', 'mid', 'old']);
	});

	it('公開日が同じなら ID の昇順にし、順番を毎回そろえる', () => {
		const posts = [post('b', '2026-01-01'), post('a', '2026-01-01')];
		expect(sortByNewest(posts).map((p) => p.id)).toEqual(['a', 'b']);
	});

	it('元の配列を変えない', () => {
		const posts = [post('old', '2026-01-01'), post('new', '2026-03-01')];
		sortByNewest(posts);
		expect(posts.map((p) => p.id)).toEqual(['old', 'new']);
	});
});

describe('連載', () => {
	// 公開日の順番と、連載の順番(seriesOrder)が違う場合も含める
	const posts = [
		post('grid-2', '2026-02-01', { series: 'off-grid', seriesOrder: 2 }),
		post('grid-1', '2026-03-01', { series: 'off-grid', seriesOrder: 1 }),
		post('grid-3', '2026-01-01', { series: 'off-grid', seriesOrder: 3 }),
		post('server-1', '2026-01-15', { series: 'home-server', seriesOrder: 1 }),
		post('single', '2026-01-20'),
	];
	const byId = (id: string) => {
		const found = posts.find((p) => p.id === id);
		if (!found) throw new Error(`テストの記事 ${id} がない`);
		return found;
	};

	it('getSeriesPosts は、その連載の記事だけを seriesOrder の順に返す', () => {
		expect(getSeriesPosts(posts, 'off-grid').map((p) => p.id)).toEqual([
			'grid-1',
			'grid-2',
			'grid-3',
		]);
		expect(getSeriesPosts(posts, 'none')).toEqual([]);
	});

	it('途中の回は、前の回と次の回を返す', () => {
		const { prev, next } = getSeriesNeighbors(posts, byId('grid-2'));
		expect(prev?.id).toBe('grid-1');
		expect(next?.id).toBe('grid-3');
	});

	it('最初の回には前の回がなく、最後の回には次の回がない', () => {
		expect(getSeriesNeighbors(posts, byId('grid-1')).prev).toBeUndefined();
		expect(getSeriesNeighbors(posts, byId('grid-1')).next?.id).toBe('grid-2');
		expect(getSeriesNeighbors(posts, byId('grid-3')).prev?.id).toBe('grid-2');
		expect(getSeriesNeighbors(posts, byId('grid-3')).next).toBeUndefined();
	});

	it('ほかの連載の記事を前後の回にしない', () => {
		expect(getSeriesNeighbors(posts, byId('server-1'))).toEqual({
			prev: undefined,
			next: undefined,
		});
	});

	it('連載に入っていない記事は、前後の回がない', () => {
		expect(getSeriesNeighbors(posts, byId('single'))).toEqual({});
	});

	it('本番で draft の回を除いたあとは、その回を飛ばして前後をつなぐ', () => {
		const withDraft = [
			post('a-1', '2026-01-01', { series: 's', seriesOrder: 1 }),
			post('a-2', '2026-01-02', { series: 's', seriesOrder: 2, draft: true }),
			post('a-3', '2026-01-03', { series: 's', seriesOrder: 3 }),
		];
		const published = withDraft.filter((p) => isVisible(p, false));
		const { prev, next } = getSeriesNeighbors(published, published[0]);
		expect(prev).toBeUndefined();
		expect(next?.id).toBe('a-3');
	});
});

describe('assertSeriesExist', () => {
	const seriesIds = new Set(['off-grid']);

	it('連載がすべてあれば、何もしない', () => {
		const posts = [
			post('a', '2026-01-01', { series: 'off-grid', seriesOrder: 1 }),
			post('b', '2026-01-01'),
		];
		expect(() => assertSeriesExist(posts, seriesIds)).not.toThrow();
	});

	it('存在しない連載を指す記事があれば、記事と連載の ID を挙げて失敗する', () => {
		const posts = [post('a', '2026-01-01', { series: 'typo', seriesOrder: 1 })];
		expect(() => assertSeriesExist(posts, seriesIds)).toThrow('a(series: typo)');
	});
});

describe('assertTagsExist', () => {
	const tagIds = new Set(['solar', 'wiring']);

	it('タグがすべて tags.json にあれば、何もしない', () => {
		const posts = [post('a', '2026-01-01', { tags: ['solar', 'wiring'] }), post('b', '2026-01-01')];
		expect(() => assertTagsExist(posts, tagIds)).not.toThrow();
	});

	it('tags.json にないタグを書いた記事があれば、記事とタグを挙げて失敗する', () => {
		const posts = [
			post('a', '2026-01-01', { tags: ['solar', 'ソーラー'] }),
			post('b', '2026-01-01', { tags: ['typo'] }),
		];
		expect(() => assertTagsExist(posts, tagIds)).toThrow('a(tags: ソーラー), b(tags: typo)');
	});
});

describe('tagName', () => {
	const names = new Map([['solar', 'ソーラー']]);

	it('タグの ID を、tags.json の表示名にする', () => {
		expect(tagName(names, 'solar')).toBe('ソーラー');
	});

	it('表にない ID は、そのまま返す', () => {
		expect(tagName(names, 'unknown')).toBe('unknown');
	});
});

describe('getPosts', () => {
	let blog: TestPost[];
	let series: { id: string }[];
	let tags: { id: string }[];

	beforeEach(() => {
		blog = [
			post('old', '2026-01-01'),
			post('draft', '2026-03-01', { draft: true }),
			post('new', '2026-02-01', { series: 'off-grid', seriesOrder: 1 }),
		];
		series = [{ id: 'off-grid' }];
		tags = [{ id: 'solar' }];
		getCollection.mockReset();
		getCollection.mockImplementation(
			async (name: string) => ({ blog, series, tags })[name as 'blog' | 'series' | 'tags'],
		);
	});

	it('本番では draft を除き、新しい順に返す', async () => {
		expect((await getPosts(false)).map((p) => p.id)).toEqual(['new', 'old']);
	});

	it('開発では draft も含めて、新しい順に返す', async () => {
		expect((await getPosts(true)).map((p) => p.id)).toEqual(['draft', 'new', 'old']);
	});

	it('引数を省くと、Vitest(開発モード)なので draft も含める', async () => {
		expect(import.meta.env.DEV).toBe(true);
		expect((await getPosts()).map((p) => p.id)).toContain('draft');
	});

	it('存在しない連載を指す記事があれば失敗する(draft の記事でも)', async () => {
		blog.push(post('typo', '2026-01-01', { draft: true, series: 'no-such', seriesOrder: 1 }));
		await expect(getPosts(false)).rejects.toThrow('typo(series: no-such)');
	});

	it('tags.json にないタグを書いた記事があれば失敗する(draft の記事でも)', async () => {
		blog.push(post('typo', '2026-01-01', { draft: true, tags: ['no-such'] }));
		await expect(getPosts(false)).rejects.toThrow('typo(tags: no-such)');
	});
});

describe('getRelatedPosts', () => {
	it('同じ連載か同じタグの記事を返し、記事自身と無関係の記事は含めない', () => {
		const current = post('current', '2026-01-10', {
			series: 's',
			seriesOrder: 2,
			tags: ['solar'],
		});
		const posts = [
			current,
			post('same-series', '2026-01-01', { series: 's', seriesOrder: 1 }),
			post('same-tag', '2026-01-02', { tags: ['solar'] }),
			post('other-series', '2026-01-03', { series: 'x', seriesOrder: 1, tags: ['diy'] }),
			post('no-tags', '2026-01-04'),
		];
		expect(getRelatedPosts(posts, current).map((p) => p.id)).toEqual(['same-series', 'same-tag']);
	});

	it('同じ連載を先に、次に同じタグの多い順、そのあとは新しい順に並べる', () => {
		const current = post('current', '2026-01-10', {
			series: 's',
			seriesOrder: 1,
			tags: ['a', 'b'],
		});
		const posts = [
			current,
			post('one-tag-new', '2026-03-01', { tags: ['a'] }),
			post('one-tag-old', '2026-01-01', { tags: ['b'] }),
			post('two-tags', '2026-01-02', { tags: ['a', 'b'] }),
			post('series', '2026-01-03', { series: 's', seriesOrder: 2 }),
		];
		expect(getRelatedPosts(posts, current, 10).map((p) => p.id)).toEqual([
			'series',
			'two-tags',
			'one-tag-new',
			'one-tag-old',
		]);
	});

	it('既定では 3 件までにする', () => {
		const current = post('current', '2026-01-10', { tags: ['a'] });
		const posts = [
			current,
			...[1, 2, 3, 4, 5].map((n) => post(`p${n}`, `2026-01-0${n}`, { tags: ['a'] })),
		];
		expect(getRelatedPosts(posts, current).map((p) => p.id)).toEqual(['p5', 'p4', 'p3']);
	});

	it('連載に入っていない記事どうしを、連載が同じとみなさない', () => {
		const current = post('current', '2026-01-10');
		const posts = [current, post('other', '2026-01-01')];
		expect(getRelatedPosts(posts, current)).toEqual([]);
	});
});
