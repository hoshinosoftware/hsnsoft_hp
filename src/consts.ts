export const SITE_TITLE = 'ホシノソフトウェア';
export const SITE_DESCRIPTION =
	'ホシノソフトウェアは、ものづくり記、製品レビュー、コラムを配信しているWEBメディアです。';

export const COPYRIGHT_HOLDER = 'hsnsoft.io';

/** 著作権表記の年(毎年は変えず、この年に固定する) */
export const COPYRIGHT_YEAR = 2025;

export const CONTACT_EMAIL = 'contact@hsnsoft.io';

export const DEFAULT_OG_IMAGE = {
	path: '/ogp/hsnsoftio-ogp.png',
	width: 1200,
	height: 630,
	alt: SITE_TITLE,
} as const;

export const POST_KIND_LABELS = {
	build: '制作記',
	review: 'レビュー',
	column: 'コラム',
} as const;

export const POST_STATUS_LABELS = {
	planning: '計画中',
	'in-progress': '進行中',
	done: '完成',
} as const;

/** 以下の URL には base を付けない(リンクにするときは withBase() を通す) */
export const SECURITY_PAGE_PATH = '/security/';

export const PRIVACY_PAGE_PATH = '/privacy/';
