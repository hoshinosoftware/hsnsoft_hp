import { describe, expect, it } from 'vitest';
import { isMaintenanceMode } from './maintenance';

describe('メンテナンスモードの切り替え', () => {
	it('環境変数がなければ、package.json の config.maintenance に従う', () => {
		expect(isMaintenanceMode(undefined, { maintenance: true })).toBe(true);
		expect(isMaintenanceMode(undefined, { maintenance: false })).toBe(false);
		expect(isMaintenanceMode('', { maintenance: true })).toBe(true);
		expect(isMaintenanceMode(undefined, undefined)).toBe(false);
		// 文字列の "true" などは、書き間違いとみなしてオンにしない
		expect(isMaintenanceMode(undefined, { maintenance: 'true' })).toBe(false);
	});

	it('環境変数があれば、package.json より優先する', () => {
		expect(isMaintenanceMode('1', { maintenance: false })).toBe(true);
		expect(isMaintenanceMode('true', undefined)).toBe(true);
		expect(isMaintenanceMode('0', { maintenance: true })).toBe(false);
		expect(isMaintenanceMode('false', { maintenance: true })).toBe(false);
	});

	it('環境変数の値が 1 / 0 / true / false のどれでもなければ、ビルドを止める', () => {
		expect(() => isMaintenanceMode('yes', undefined)).toThrow('HSNSOFT_MAINTENANCE');
	});
});
