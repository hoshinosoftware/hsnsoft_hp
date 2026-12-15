import { type CollectionEntry, getCollection } from 'astro:content';

export type PgpKey = CollectionEntry<'pgpKeys'>;

type PgpKeyLike = {
	id: string;
	data: { fingerprint: string; expires: string };
};

export type PgpKeyStatus = 'current' | 'expired' | 'upcoming';

export const PGP_KEY_STATUS_LABELS: Record<PgpKeyStatus, string> = {
	current: '現行',
	expired: '期限切れ',
	upcoming: '次期',
};

/** 以下の URL には base を付けない(リンクにするときは withBase() を通す) */
/** 鍵の一覧のページ。公開鍵のファイルは、Issue #64 の決まりどおり /pgp/ に置いたまま */
export const PGP_PAGE_PATH = '/security/pgp/';

export const BUILD_DATE_ENV = 'HSNSOFT_BUILD_DATE';

export function keyFileName(year: string): string {
	return `hsnsoft_${year}_pgp.asc`;
}

export function keyPath(year: string): string {
	return `/pgp/${keyFileName(year)}`;
}

export function programPath(program: string, file: string): string {
	return `/program/${encodeURIComponent(program)}/${encodeURIComponent(file)}`;
}

/** ユーザー ID の画像(scripts/pgp-user-id-image.mjs で作る) */
export function userIdImagePath(year: string): string {
	return `/pgp/hsnsoft_${year}_uid.png`;
}

/** 「名前 <メールアドレス>」の名前 */
export function userIdName(userId: string): string {
	return userId.replace(/\s*<[^>]*>\s*$/, '');
}

export function keyserverUrl(fingerprint: string): string {
	return `https://keys.openpgp.org/search?q=${fingerprint}`;
}

/** GnuPG や Kleopatra と同じ見た目(4 桁ずつ、半分の所に空白を 2 つ)にして、読者が見比べやすくする */
export function formatFingerprint(fingerprint: string): string {
	const groups = fingerprint.match(/.{1,4}/g) ?? [];
	return `${groups.slice(0, 5).join(' ')}  ${groups.slice(5).join(' ')}`;
}

/**
 * 鍵 ID は、フィンガープリントの末尾 16 桁(長い鍵 ID)。末尾 8 桁の短い鍵 ID は、別の鍵と重なるものを作れるので使わない
 */
export function keyId(fingerprint: string): string {
	return fingerprint.slice(-16);
}

export function formatDate(date: string): string {
	return date.replaceAll('-', '/');
}

/**
 * 日本時間の今日(YYYY-MM-DD)。鍵の有効期限は日本時間の日付で決める。
 * E2E のテストでは、日付によって結果が変わらないように、環境変数で日付を固定する
 */
export function today(
	now: Date = new Date(),
	override: string | undefined = process.env[BUILD_DATE_ENV],
): string {
	if (override) {
		if (!/^\d{4}-\d{2}-\d{2}$/.test(override)) {
			throw new Error(`${BUILD_DATE_ENV} は YYYY-MM-DD で指定してください: ${override}`);
		}
		return override;
	}
	return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(now);
}

export function keyStatus(key: PgpKeyLike, date: string): PgpKeyStatus {
	if (key.data.expires < date) return 'expired';
	const year = date.slice(0, 4);
	if (key.id > year) return 'upcoming';
	return key.id === year ? 'current' : 'expired';
}

/** 現行の鍵は、今年の鍵。年が明けたら、ビルドし直すと次の年の鍵に切り替わる */
export function findCurrentKey<T extends PgpKeyLike>(keys: readonly T[], date: string): T {
	const key = keys.find((k) => keyStatus(k, date) === 'current');
	if (!key) {
		throw new Error(
			`今年(${date.slice(0, 4)}年)の有効な OpenPGP 鍵が src/content/pgp-keys.json にありません。` +
				'新しい鍵を作って、public/pgp/ と pgp-keys.json に追加してください。',
		);
	}
	return key;
}

export function findKey<T extends PgpKeyLike>(keys: readonly T[], year: string | number): T {
	const key = keys.find((k) => k.id === String(year));
	if (!key) {
		throw new Error(
			`${year}年の OpenPGP 鍵は src/content/pgp-keys.json にありません。` +
				`署名に使った鍵の年を指定してください(登録済み: ${keys.map((k) => k.id).join(', ')})。`,
		);
	}
	return key;
}

export function sortKeysNewest<T extends PgpKeyLike>(keys: readonly T[]): T[] {
	return [...keys].sort((a, b) => b.id.localeCompare(a.id));
}

export async function getPgpKeys(): Promise<PgpKey[]> {
	return sortKeysNewest(await getCollection('pgpKeys'));
}
