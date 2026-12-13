/** メンテナンスモードを切り替える環境変数 */
export const MAINTENANCE_ENV = 'HSNSOFT_MAINTENANCE';

/**
 * メンテナンスモードでビルドするかどうか。
 * 環境変数 HSNSOFT_MAINTENANCE があればそれに従い(1 でオン、0 でオフ)、
 * なければ package.json の config.maintenance(true でオン)に従う
 */
export function isMaintenanceMode(
	envValue: string | undefined,
	packageConfig: { maintenance?: unknown } | undefined,
): boolean {
	if (envValue === undefined || envValue === '') return packageConfig?.maintenance === true;
	if (envValue === '1' || envValue === 'true') return true;
	if (envValue === '0' || envValue === 'false') return false;
	throw new Error(`${MAINTENANCE_ENV} には 1 か 0 を書いてください(今の値: ${envValue})`);
}
