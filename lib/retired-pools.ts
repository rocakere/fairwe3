// 2026-12-18 误建主网旧池/旧 mint 硬黑名单。
// 这两枚地址不归属 FAIR 正式发行，任何页面、API、keeper 腿都不得展示或处理。
// 旧池/旧 mint 无法在链上关闭（DBC 无 close_pool，mint/freeze/metadata 权限已撤销），
// 因此必须在发现层做 fail-closed 隔离；不要随主网配置启用而删除。
export const RETIRED_MINTS = new Set<string>([
  '6rJ2yXLVbuyhNQrJBdCYgQEXw7tcyojqiqYYfKMnPGAs',
]);

export const RETIRED_POOLS = new Set<string>([
  '4a6PFxN7e1xd9rSraKdPy7UxYHuXgLU7addcxCwLfcSK',
]);

export function isRetiredMint(mint: string): boolean {
  return RETIRED_MINTS.has(mint);
}

export function isRetiredPool(pool: string, mint?: string): boolean {
  return RETIRED_POOLS.has(pool) || (!!mint && RETIRED_MINTS.has(mint));
}