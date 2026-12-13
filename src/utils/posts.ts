import { type CollectionEntry, getCollection } from 'astro:content';

export type Post = CollectionEntry<'blog'>;

type PostLike = {
	id: string;
	data: {
		pubDate: Date;
		draft: boolean;
		series?: { id: string };
		seriesOrder?: number;
	};
};

type RelatedPostLike = PostLike & { data: { tags: readonly string[] } };

export const RELATED_POSTS_LIMIT = 3;

export function isVisible(post: PostLike, includeDrafts: boolean): boolean {
	return includeDrafts || !post.data.draft;
}

export function sortByNewest<T extends PostLike>(posts: readonly T[]): T[] {
	return [...posts].sort(
		(a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf() || a.id.localeCompare(b.id),
	);
}

export function getSeriesPosts<T extends PostLike>(posts: readonly T[], seriesId: string): T[] {
	return posts
		.filter((post) => post.data.series?.id === seriesId)
		.sort((a, b) => (a.data.seriesOrder ?? 0) - (b.data.seriesOrder ?? 0));
}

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
 * 一覧、記事ページ、RSS は、draft の扱いをそろえるため、必ずこの関数で記事を取る。
 * 存在しない連載を指す記事があっても、Astro はログを出すだけでビルドを続けるので、ここでビルドを失敗させる
 * (tags.json にないタグも同じ。draft の記事も含めて確かめる)。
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

type MagazinePostLike = PostLike & {
	data: { recommended: boolean; status?: string };
};

export function getRecommendedPosts<T extends MagazinePostLike>(posts: readonly T[]): T[] {
	return sortByNewest(posts.filter((post) => post.data.recommended));
}

export const LATEST_LIMIT = 10;

/** 広い画面で 4 列 × 2 段に収まる数 */
export const SERIES_SHELF_LIMIT = 8;

export type SeriesShelfItem<S, T> = {
	series: S;
	count: number;
	latest: T;
	first: T;
};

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

export async function getTagNames(): Promise<ReadonlyMap<string, string>> {
	const tags = await getCollection('tags');
	return new Map(tags.map((tag) => [tag.id, tag.data.name]));
}

export function tagName(names: ReadonlyMap<string, string>, tagId: string): string {
	return names.get(tagId) ?? tagId;
}

export function getAllTags(posts: readonly RelatedPostLike[]): string[] {
	return [...new Set(posts.flatMap((post) => post.data.tags))].sort((a, b) => a.localeCompare(b));
}

export function getTagPosts<T extends RelatedPostLike>(posts: readonly T[], tag: string): T[] {
	return sortByNewest(posts.filter((post) => post.data.tags.includes(tag)));
}

/** 以下の URL には base を付けない(リンクにするときは withBase() を通す) */
export const MAGAZINE_PATH = '/magazine/';

export function postPath(postId: string): string {
	return `${MAGAZINE_PATH}${postId}/`;
}

export function tagPath(tagId: string): string {
	return `${MAGAZINE_PATH}tags/${encodeURIComponent(tagId)}/`;
}

export function seriesPath(seriesId: string): string {
	return `${MAGAZINE_PATH}series/${seriesId}/`;
}

/** Astro の paginate() が作る URL は末尾に / が付かないので、サイトのほかの URL とそろえるためにここで作る */
export function latestPagePath(pageNumber: number): string {
	return pageNumber <= 1 ? '/' : `${MAGAZINE_PATH}page/${pageNumber}/`;
}

export function paginationItems(current: number, last: number): (number | '…')[] {
	const pages = [...new Set([1, current - 1, current, current + 1, last])]
		.filter((n) => n >= 1 && n <= last)
		.sort((a, b) => a - b);
	return pages.flatMap((n, i) => {
		const prev = pages[i - 1];
		if (prev === undefined || n - prev === 1) return [n];
		return n - prev === 2 ? [n - 1, n] : ['…', n];
	});
}

export const SERIES_LIST_PATH = `${MAGAZINE_PATH}series/`;
