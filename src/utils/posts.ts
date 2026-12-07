import { type CollectionEntry, getCollection } from 'astro:content';

export type Post = CollectionEntry<'blog'>;

/** 並べ替えと連載の計算に使う、記事の最低限の形 */
type PostLike = {
	id: string;
	data: {
		pubDate: Date;
		draft: boolean;
		series?: { id: string };
		seriesOrder?: number;
	};
};

/**
 * 記事を表示してよいか。
 * 本番のビルドでは draft: true の記事を除き、開発サーバーではすべて表示する。
 */
export function isVisible(post: PostLike, includeDrafts: boolean): boolean {
	return includeDrafts || !post.data.draft;
}

/** 新しい順に並べる(元の配列は変えない)。公開日が同じなら ID の昇順 */
export function sortByNewest<T extends PostLike>(posts: readonly T[]): T[] {
	return [...posts].sort(
		(a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf() || a.id.localeCompare(b.id),
	);
}

/** 連載の記事を、seriesOrder の昇順に並べて返す */
export function getSeriesPosts<T extends PostLike>(posts: readonly T[], seriesId: string): T[] {
	return posts
		.filter((post) => post.data.series?.id === seriesId)
		.sort((a, b) => (a.data.seriesOrder ?? 0) - (b.data.seriesOrder ?? 0));
}

/**
 * 連載の中で、指定した記事の前の回と次の回を返す。
 * 連載に入っていない記事なら、どちらも undefined。
 */
export function getSeriesNeighbors<T extends PostLike>(
	posts: readonly T[],
	post: T,
): { prev?: T; next?: T } {
	const seriesId = post.data.series?.id;
	if (!seriesId) return {};
	const list = getSeriesPosts(posts, seriesId);
	const index = list.findIndex((p) => p.id === post.id);
	if (index === -1) return {};
	return { prev: list[index - 1], next: list[index + 1] };
}

/**
 * 記事の series が、どれも src/content/series/ にある連載を指しているかを確かめる。
 * 存在しない連載を指す記事があれば、その記事の ID と連載の ID を挙げて例外を投げる。
 */
export function assertSeriesExist(posts: readonly PostLike[], seriesIds: ReadonlySet<string>) {
	const missing = posts.flatMap((post) => {
		const seriesId = post.data.series?.id;
		return seriesId && !seriesIds.has(seriesId) ? [`${post.id}(series: ${seriesId})`] : [];
	});
	if (missing.length > 0) {
		throw new Error(
			`存在しない連載を指している記事があります: ${missing.join(', ')}。` +
				'src/content/series/<連載の ID>/index.md を作るか、series を直してください。',
		);
	}
}

/**
 * 表示してよい記事を、新しい順に取得する。
 * 一覧、記事ページ、RSS はすべてこの関数を使い、draft の扱いをそろえる。
 *
 * 存在しない連載を指す記事があると、Astro はログを出すだけでビルドを続けるため、
 * ここで確かめてビルドを失敗させる(draft の記事も含めて確かめる)。
 */
export async function getPosts(includeDrafts: boolean = import.meta.env.DEV): Promise<Post[]> {
	const [all, series] = await Promise.all([getCollection('blog'), getCollection('series')]);
	assertSeriesExist(all, new Set(series.map((s) => s.id)));
	return sortByNewest(all.filter((post) => isVisible(post, includeDrafts)));
}
