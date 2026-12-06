/**
 * サイト内の絶対パスに base (astro.config の `base`) を付与する。
 * base が '/'(ルート公開)のときは何も付けずにそのまま返す。
 * `#` や外部 URL などスラッシュ始まりでないものはそのまま返す。
 */
export function withBase(path: string): string {
	if (!path.startsWith('/')) return path;
	const base = (import.meta.env.BASE_URL ?? '/').replace(/\/+$/, '');
	return `${base}${path}`;
}
