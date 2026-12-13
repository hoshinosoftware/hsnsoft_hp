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
 * 記事の series が、どれも src/content/series.json にある連載を指しているかを確かめる。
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
				'src/content/series.json に連載を足すか、series を直してください。',
		);
	}
}

/**
 * 記事の tags が、どれも src/content/tags.json にあるタグの ID かを確かめる。
 * ないタグを書いた記事があれば、その記事の ID とタグを挙げて例外を投げる。
 */
export function assertTagsExist(posts: readonly RelatedPostLike[], tagIds: ReadonlySet<string>) {
	const missing = posts.flatMap((post) =>
		post.data.tags.filter((tag) => !tagIds.has(tag)).map((tag) => `${post.id}(tags: ${tag})`),
	);
	if (missing.length > 0) {
		throw new Error(
			`tags.json にないタグを書いた記事があります: ${missing.join(', ')}。` +
				'src/content/tags.json にタグを足すか、tags を直してください(tags には表示名ではなく ID を書きます)。',
		);
	}
}

/**
 * 表示してよい記事を、新しい順に取得する。
 * 一覧、記事ページ、RSS はすべてこの関数を使い、draft の扱いをそろえる。
 *
 * 存在しない連載を指す記事があると、Astro はログを出すだけでビルドを続けるため、
 * ここで確かめてビルドを失敗させる。tags.json にないタグも、同じくビルドを失敗させる
 * (どちらも draft の記事も含めて確かめる)。
 */
export async function getPosts(includeDrafts: boolean = import.meta.env.DEV): Promise<Post[]> {
	const [all, series, tags] = await Promise.all([
		getCollection('blog'),
		getCollection('series'),
		getCollection('tags'),
	]);
	assertSeriesExist(all, new Set(series.map((s) => s.id)));
	assertTagsExist(all, new Set(tags.map((t) => t.id)));
	return sortByNewest(all.filter((post) => isVisible(post, includeDrafts)));
}

/** ピックアップと連載の棚の計算に使う、記事の最低限の形 */
type MagazinePostLike = PostLike & {
	data: { recommended: boolean; status?: string };
};

/** 「ピックアップ」タブの記事(recommended: true の記事)を、新しい順に返す */
export function getRecommendedPosts<T extends MagazinePostLike>(posts: readonly T[]): T[] {
	return sortByNewest(posts.filter((post) => post.data.recommended));
}

/**
 * 新着の 1 ページの記事の数。トップの「新着」タブが 1 ページ目で、
 * 2 ページ目からは /magazine/page/<番号>/ に、同じ数ずつ出す
 */
export const LATEST_LIMIT = 10;

/** トップの連載の棚に出す連載の最大の数(広い画面で 4 列 × 2 段)。超えるときは、連載の一覧ページへのリンクを置く */
export const SERIES_SHELF_LIMIT = 8;

/** 連載の棚に並べる、連載 1 つ分の情報 */
export type SeriesShelfItem<S, T> = {
	series: S;
	/** 表示する記事の数 */
	count: number;
	/** 最新の回(seriesOrder がいちばん大きい回) */
	latest: T;
	/** 第 1 回 */
	first: T;
};

/**
 * 連載の棚を作る。表示する記事が 1 本もない連載は出さない。
 * 並び順は、いちばん新しく公開された回が新しい連載から。
 */
export function getSeriesShelf<S extends { id: string }, T extends MagazinePostLike>(
	posts: readonly T[],
	seriesList: readonly S[],
): SeriesShelfItem<S, T>[] {
	return seriesList
		.flatMap((series) => {
			const list = getSeriesPosts(posts, series.id);
			if (list.length === 0) return [];
			const newestPubDate = Math.max(...list.map((p) => p.data.pubDate.valueOf()));
			return [
				{
					series,
					count: list.length,
					latest: list[list.length - 1],
					first: list[0],
					newestPubDate,
				},
			];
		})
		.sort((a, b) => b.newestPubDate - a.newestPubDate || a.series.id.localeCompare(b.series.id))
		.map(({ series, count, latest, first }) => ({ series, count, latest, first }));
}

/**
 * タグの ID から表示名を引く表を返す(src/content/tags.json から作る)。
 * 記事の tags は getPosts() で確かめてあるので、記事のタグの ID は必ず表にある
 */
export async function getTagNames(): Promise<ReadonlyMap<string, string>> {
	const tags = await getCollection('tags');
	return new Map(tags.map((tag) => [tag.id, tag.data.name]));
}

/** タグの ID を表示名にする。表にない ID は、そのまま返す */
export function tagName(names: ReadonlyMap<string, string>, tagId: string): string {
	return names.get(tagId) ?? tagId;
}

/** 記事に付いているタグの ID を、重複なしで、ID の順に返す */
export function getAllTags(posts: readonly RelatedPostLike[]): string[] {
	return [...new Set(posts.flatMap((post) => post.data.tags))].sort((a, b) => a.localeCompare(b));
}

/** タグの付いた記事を、新しい順に返す */
export function getTagPosts<T extends RelatedPostLike>(posts: readonly T[], tag: string): T[] {
	return sortByNewest(posts.filter((post) => post.data.tags.includes(tag)));
}

/** 記事、連載の目次、タグの一覧の URL の土台(base は付けない)。マガジンのトップはサイトのトップ(/)に置く */
export const MAGAZINE_PATH = '/magazine/';

/** 記事のページの URL(base は付けない) */
export function postPath(postId: string): string {
	return `${MAGAZINE_PATH}${postId}/`;
}

/** タグの一覧ページの URL(base は付けない)。tagId は tags.json の id(英小文字、数字、ハイフン) */
export function tagPath(tagId: string): string {
	return `${MAGAZINE_PATH}tags/${encodeURIComponent(tagId)}/`;
}

/** 連載の目次ページの URL(base は付けない) */
export function seriesPath(seriesId: string): string {
	return `${MAGAZINE_PATH}series/${seriesId}/`;
}

/**
 * 新着のページの URL(base は付けない)。1 ページ目はトップ(/)、2 ページ目からは /magazine/page/<番号>/。
 * Astro の paginate() が作る URL は末尾に / が付かないので、サイトのほかの URL とそろえるためにここで作る
 */
export function latestPagePath(pageNumber: number): string {
	return pageNumber <= 1 ? '/' : `${MAGAZINE_PATH}page/${pageNumber}/`;
}

/**
 * ページ送りに並べるページ番号。最初と最後のページ、今のページとその前後 1 ページを出し、
 * 間が空くところは '…' にする。例: 今が 5 ページ目で全 9 ページなら [1, '…', 4, 5, 6, '…', 9]
 */
export function paginationItems(current: number, last: number): (number | '…')[] {
	const pages = [...new Set([1, current - 1, current, current + 1, last])]
		.filter((n) => n >= 1 && n <= last)
		.sort((a, b) => a - b);
	return pages.flatMap((n, i) => {
		const prev = pages[i - 1];
		if (prev === undefined || n - prev === 1) return [n];
		// 1 つだけ飛ぶときは '…' にせず、その番号を出す
		return n - prev === 2 ? [n - 1, n] : ['…', n];
	});
}

/** 連載の一覧ページの URL(base は付けない) */
export const SERIES_LIST_PATH = `${MAGAZINE_PATH}series/`;

/**
 * 連載をジャンルごとに分ける。ジャンルは genres の順に並べ、連載のないジャンルは除く。
 * 同じジャンルの中は、items の順(getSeriesShelf の順: 新しく公開された回がある連載から)のまま
 */
export function groupSeriesByGenre<I extends { series: { data: { genre: string } } }>(
	items: I[],
	genres: readonly I['series']['data']['genre'][],
): { genre: I['series']['data']['genre']; items: I[] }[] {
	return genres
		.map((genre) => ({ genre, items: items.filter((item) => item.series.data.genre === genre) }))
		.filter((group) => group.items.length > 0);
}
