import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	findCurrentKey,
	findKey,
	formatDate,
	formatFingerprint,
	keyId,
	keyPath,
	keyserverUrl,
	keyStatus,
	programPath,
	sortKeysNewest,
	today,
	userIdImagePath,
	userIdName,
} from './pgp';

const key = (id: string, expires = `${id}-12-31`) => ({
	id,
	data: { fingerprint: id.padStart(40, '0'), expires },
});

describe('formatFingerprint', () => {
	it('4 桁ずつ区切り、半分の所は空白を 2 つにする', () => {
		expect(formatFingerprint('410B672DB543B7E8529B5550948A0D7D9A8BB4BF')).toBe(
			'410B 672D B543 B7E8 529B  5550 948A 0D7D 9A8B B4BF',
		);
	});
});

describe('keyId', () => {
	it('フィンガープリントの末尾 16 桁を返す', () => {
		expect(keyId('410B672DB543B7E8529B5550948A0D7D9A8BB4BF')).toBe('948A0D7D9A8BB4BF');
	});
});

describe('userIdName', () => {
	it('メールアドレスを除いた名前を返す', () => {
		expect(userIdName('Hoshinosoftware <devops@hsnsoft.io>')).toBe('Hoshinosoftware');
		expect(userIdName('Name only')).toBe('Name only');
	});
});

describe('パスと URL', () => {
	it('base を付けないパスを返す', () => {
		expect(keyPath('2026')).toBe('/pgp/hsnsoft_2026_pgp.asc');
		expect(userIdImagePath('2026')).toBe('/pgp/hsnsoft_2026_uid.png');
		expect(programPath('a b', 'c.zip')).toBe('/program/a%20b/c.zip');
	});

	it('keys.openpgp.org はフィンガープリントで検索する', () => {
		expect(keyserverUrl('410B672DB543B7E8529B5550948A0D7D9A8BB4BF')).toBe(
			'https://keys.openpgp.org/search?q=410B672DB543B7E8529B5550948A0D7D9A8BB4BF',
		);
	});

	it('日付は / で区切る', () => {
		expect(formatDate('2026-12-31')).toBe('2026/12/31');
	});
});

describe('today', () => {
	it('日本時間の日付を返す(UTC ではまだ前の日でも)', () => {
		expect(today(new Date('2026-12-31T15:00:00Z'), undefined)).toBe('2027-01-01');
		expect(today(new Date('2026-12-31T14:59:59Z'), undefined)).toBe('2026-12-31');
	});

	it('環境変数で日付を固定できる', () => {
		expect(today(new Date('2030-01-01T00:00:00Z'), '2026-06-01')).toBe('2026-06-01');
	});

	it('固定する日付の形が違えばエラーにする', () => {
		expect(() => today(new Date(), '2026/06/01')).toThrow('YYYY-MM-DD');
	});
});

describe('keyStatus', () => {
	it('今年の鍵は現行、前の年は期限切れ、次の年は次期', () => {
		expect(keyStatus(key('2026'), '2026-12-15')).toBe('current');
		expect(keyStatus(key('2025'), '2026-12-15')).toBe('expired');
		expect(keyStatus(key('2027'), '2026-12-15')).toBe('upcoming');
	});

	it('有効期限の日の終わりまでは現行で、次の日から期限切れ', () => {
		expect(keyStatus(key('2026'), '2026-12-31')).toBe('current');
		expect(keyStatus(key('2026'), '2027-01-01')).toBe('expired');
		expect(keyStatus(key('2026', '2026-06-30'), '2026-07-01')).toBe('expired');
	});
});

describe('findCurrentKey', () => {
	it('今年の鍵を返す', () => {
		const keys = [key('2025'), key('2026'), key('2027')];
		expect(findCurrentKey(keys, '2026-12-15').id).toBe('2026');
		expect(findCurrentKey(keys, '2027-01-01').id).toBe('2027');
	});

	it('今年の有効な鍵がなければ、ビルドを止める', () => {
		expect(() => findCurrentKey([key('2026')], '2027-01-01')).toThrow('2027年');
	});
});

describe('findKey', () => {
	it('年は数でも文字でも指定できる', () => {
		const keys = [key('2025'), key('2026')];
		expect(findKey(keys, 2025).id).toBe('2025');
		expect(findKey(keys, '2026').id).toBe('2026');
	});

	it('ない年を指定したら、ビルドを止める', () => {
		expect(() => findKey([key('2026')], 2024)).toThrow('2024年の OpenPGP 鍵');
	});
});

describe('sortKeysNewest', () => {
	it('新しい年から並べる', () => {
		expect(sortKeysNewest([key('2025'), key('2027'), key('2026')]).map((k) => k.id)).toEqual([
			'2027',
			'2026',
			'2025',
		]);
	});
});

/** 鍵のパケットの公開鍵アルゴリズムと曲線を、サイトに出す名前にする(知らないものはテストを失敗させる) */
function algorithmName(body: Buffer): string {
	const algorithm = body[5];
	const curve = body.subarray(7, 7 + body[6]).toString('hex');
	const names: Record<string, string> = {
		'22:2b06010401da470f01': 'EdDSA Ed25519',
		'18:2b060104019755010501': 'ECDH Curve25519',
	};
	const name = names[`${algorithm}:${curve}`];
	if (!name)
		throw new Error(
			`知らないアルゴリズムです(${algorithm}:${curve})。algorithmName に足してください`,
		);
	return name;
}

type ArmoredKey = { fingerprint: string; expiresAt?: Date; keyType: string; userIds: string[] };

/** ASCII armor の公開鍵から、主鍵のフィンガープリント(v4)、有効期限、鍵タイプ、ユーザー ID を読む */
function readArmoredKey(armored: string): ArmoredKey {
	const lines = armored.split(/\r?\n/);
	const start = lines.findIndex((line) => line === '') + 1;
	const end = lines.findIndex(
		(line, i) => i >= start && (line.startsWith('=') || line.startsWith('-----')),
	);
	const bytes = Buffer.from(lines.slice(start, end).join(''), 'base64');

	const packets: { tag: number; body: Buffer }[] = [];
	for (let pos = 0; pos < bytes.length;) {
		const header = bytes[pos++];
		let tag: number;
		let length: number;
		if (header & 0x40) {
			tag = header & 0x3f;
			const first = bytes[pos++];
			if (first < 192) length = first;
			else if (first < 224) length = ((first - 192) << 8) + bytes[pos++] + 192;
			else {
				if (first !== 255) throw new Error('部分長のパケットには対応していません');
				length = bytes.readUInt32BE(pos);
				pos += 4;
			}
		} else {
			tag = (header >> 2) & 0x0f;
			const size = [1, 2, 4][header & 0x03];
			length = bytes.readUIntBE(pos, size);
			pos += size;
		}
		packets.push({ tag, body: bytes.subarray(pos, pos + length) });
		pos += length;
	}

	const publicKey = packets.find((p) => p.tag === 6);
	if (!publicKey || publicKey.body[0] !== 4) throw new Error('v4 の公開鍵のパケットがありません');
	const prefix = Buffer.from([0x99, publicKey.body.length >> 8, publicKey.body.length & 0xff]);
	const fingerprint = createHash('sha1')
		.update(Buffer.concat([prefix, publicKey.body]))
		.digest('hex')
		.toUpperCase();
	const createdAt = publicKey.body.readUInt32BE(1);
	const subkeys = packets.filter((p) => p.tag === 14).map((p) => algorithmName(p.body));
	const keyType = [
		`${algorithmName(publicKey.body)}(署名用)`,
		...subkeys.map((name) => `${name}(暗号用の副鍵)`),
	].join('、');
	const userIds = packets.filter((p) => p.tag === 13).map((p) => p.body.toString('utf8'));
	const key = { fingerprint, keyType, userIds };

	// 主鍵の有効期限は、ユーザー ID への自己署名(主鍵の直後のサブ鍵より前にある署名)の、ハッシュ対象のサブパケット 9 に入っている
	const firstSubkey = packets.findIndex((p) => p.tag === 14);
	const signatures = packets
		.slice(0, firstSubkey === -1 ? undefined : firstSubkey)
		.filter((p) => p.tag === 2 && p.body[0] === 4);
	for (const { body } of signatures) {
		const hashedLength = body.readUInt16BE(4);
		const hashed = body.subarray(6, 6 + hashedLength);
		for (let pos = 0; pos < hashed.length;) {
			let length = hashed[pos++];
			if (length >= 192 && length < 255) length = ((length - 192) << 8) + hashed[pos++] + 192;
			else if (length === 255) {
				length = hashed.readUInt32BE(pos);
				pos += 4;
			}
			const type = hashed[pos] & 0x7f;
			if (type === 9) {
				return { ...key, expiresAt: new Date((createdAt + hashed.readUInt32BE(pos + 1)) * 1000) };
			}
			pos += length;
		}
	}
	return key;
}

describe('public/pgp/ の公開鍵と src/content/pgp-keys.json', () => {
	const root = resolve(import.meta.dirname, '../..');
	const keys: {
		id: string;
		fingerprint: string;
		expires: string;
		keyType: string;
		userId: string;
	}[] = JSON.parse(readFileSync(resolve(root, 'src/content/pgp-keys.json'), 'utf8'));

	it.each(keys.map((k) => [k.id, k] as const))(
		'%s 年の鍵のフィンガープリント、有効期限、鍵タイプ、ユーザー ID が一致し、ユーザー ID の画像がある',
		(id, k) => {
			const armored = readFileSync(resolve(root, `public${keyPath(id)}`), 'utf8');
			expect(armored.split(/\r?\n/)[0]).toBe('-----BEGIN PGP PUBLIC KEY BLOCK-----');
			expect(armored).not.toContain('PRIVATE KEY');

			const { fingerprint, expiresAt, keyType, userIds } = readArmoredKey(armored);
			expect(fingerprint).toBe(k.fingerprint);
			expect(expiresAt, '有効期限のある鍵').toBeDefined();
			// 期限の時刻の 1 秒前が、日本時間で有効期限の日になる
			expect(today(new Date(expiresAt!.getTime() - 1000), undefined)).toBe(k.expires);
			expect(keyType).toBe(k.keyType);
			expect(userIds).toContain(k.userId);
			expect(existsSync(resolve(root, `public${userIdImagePath(id)}`)), 'ユーザー ID の画像').toBe(
				true,
			);
		},
	);
});
