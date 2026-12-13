/** サイト名(画面には出さず、<title>、OGP、RSS に使う) */
export const SITE_TITLE = 'ホシノソフトウェア';
/** サイトの説明。meta description と OGP に使う */
export const SITE_DESCRIPTION =
	'ホシノソフトウェアは、ものづくり記、製品レビュー、コラムを配信しているWEBメディアです。';

/** 著作権者 */
export const COPYRIGHT_HOLDER = 'hsnsoft.io';

/** 著作権表記の年(毎年は変えず、この年に固定する) */
export const COPYRIGHT_YEAR = 2025;

/** 連絡先のメールアドレス */
export const CONTACT_EMAIL = 'contact@hsnsoft.io';

/** og:image の既定の画像(public/ からのパス) */
export const DEFAULT_OG_IMAGE = {
	path: '/ogp/hsnsoftio-ogp.png',
	width: 1200,
	height: 630,
	alt: SITE_TITLE,
} as const;

/** 記事の種類の表示名 */
export const POST_KIND_LABELS = {
	build: '制作記',
	review: 'レビュー',
	column: 'コラム',
} as const;

/** 連載のジャンルの表示名(並び順は src/content.config.ts の SERIES_GENRES) */
export const SERIES_GENRE_LABELS = {
	internet: 'インターネット',
	pc: 'PC',
	network: 'ネットワーク',
	'off-grid': 'オフグリッド',
	column: 'コラム',
	pr: 'PR',
	review: 'レビュー',
} as const;

/** 制作記の進み具合の表示名 */
export const POST_STATUS_LABELS = {
	planning: '計画中',
	'in-progress': '進行中',
	done: '完成',
} as const;

/** 記事の末尾の「このメディアについて」に出す運営者 */
export const PUBLISHER_NAME = 'ホシノソフトウェア';
