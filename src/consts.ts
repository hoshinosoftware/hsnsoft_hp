/** サイト名。著作権者もこの名前を使う(画面には出さず、<title>、OGP、RSS に使う) */
export const SITE_TITLE = 'ホシノソフトウェア';
export const SITE_DESCRIPTION = 'ホシノソフトウェアのブログ兼ポートフォリオ';

/** 著作権者 */
export const COPYRIGHT_HOLDER = SITE_TITLE;

/** GitHub の組織ページ */
export const GITHUB_URL = 'https://github.com/hoshinosoftware';

/** 連絡先のメールアドレス */
export const CONTACT_EMAIL = 'devops@hsnsoft.io';

/** og:image の既定の画像(public/ からのパス) */
export const DEFAULT_OG_IMAGE = {
	path: '/ogp/hoshinosoftware-ogp.png',
	width: 1200,
	height: 630,
	alt: SITE_TITLE,
} as const;
