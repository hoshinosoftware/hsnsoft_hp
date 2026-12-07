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

/** 関連記事の計算に使う、記事の最低限の形 */
type RelatedPostLike = PostLike & { data: { tags: readonly string[] } };

/** 記事ページに出す関連記事の最大の件数 */
export const RELATED_POSTS_LIMIT = 3;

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
 * 関連記事を返す。同じ連載の記事と、タグが 1 つでも同じ記事が対象で、記事自身は含めない。
 * 並び順は、同じ連載の記事を先にし、次に同じタグの数が多い順、そのあとは新しい順。
 */
export function getRelatedPosts<T extends RelatedPostLike>(
	posts: readonly T[],
	post: T,
	limit: number = RELATED_POSTS_LIMIT,
): T[] {
	const seriesId = post.data.series?.id;
	const tags = new Set(post.data.tags);
	return sortByNewest(posts)
		.filter((other) => other.id !== post.id)
		.map((other) => ({
			other,
			sameSeries: seriesId !== undefined && other.data.series?.id === seriesId,
			sharedTags: other.data.tags.filter((tag) => tags.has(tag)).length,
		}))
		.filter(({ sameSeries, sharedTags }) => sameSeries || sharedTags > 0)
		.sort((a, b) => Number(b.sameSeries) - Number(a.sameSeries) || b.sharedTags - a.sharedTags)
		.slice(0, limit)
		.map(({ other }) => other);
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
