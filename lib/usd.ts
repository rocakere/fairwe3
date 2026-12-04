/**
 * 美元价格展示的小工具。
 * 汇率来源：/api/pools 里的 solUsd（Jupiter SOL/USDC，24h 刷新）；拿不到时所有函数返回 '—'，前端回退显示 SOL。
 */

/** 把美元单价格式化成 "$0.0000153" 这种——单价再小也不出现 "$0.00"。 */
export function fmtUsd(usd: number | null | undefined): string {
  if (usd == null || !Number.isFinite(usd) || usd <= 0) return '—';
  // 小到 12 位小数都显示不出来时，别显示成一串 0，给个下界。
  if (usd < 1e-12) return '<$0.000000000001';
  const digits = usd >= 1 ? 2 : usd >= 0.01 ? 4 : Math.min(12, Math.abs(Math.floor(Math.log10(usd))) + 2);
  return '$' + usd.toFixed(digits);
}

/** SOL 金额（lamports）→ 美元金额；汇率缺失返回 null。 */
export function lamportsToUsd(lamports: bigint | number, solUsd: number | null | undefined): number | null {
  if (solUsd == null || !Number.isFinite(solUsd) || solUsd <= 0) return null;
  return (Number(lamports) / 1e9) * solUsd;
}

/** 代币数量（原始单位，6 位小数）× 每枚美元价 → 美元金额。 */
export function tokensToUsd(rawAmount: bigint | number, priceUsd: number | null | undefined): number | null {
  if (priceUsd == null || !Number.isFinite(priceUsd) || priceUsd <= 0) return null;
  return (Number(rawAmount) / 1e6) * priceUsd;
}

/** 美元金额（非单价）用 2～4 位小数，极小值也保证不出 "$0.00"。 */
export function fmtUsdAmount(usd: number | null | undefined): string {
  if (usd == null || !Number.isFinite(usd) || usd <= 0) return '—';
  const digits = usd >= 1 ? 2 : usd >= 0.01 ? 4 : 6;
  return '$' + usd.toFixed(digits);
}
