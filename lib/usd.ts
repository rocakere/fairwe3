
export function fmtUsd(usd: number | null | undefined): string {
  if (usd == null || !Number.isFinite(usd) || usd <= 0) return '—';
  if (usd < 1e-12) return '<$0.000000000001';
  const digits = usd >= 1 ? 2 : usd >= 0.01 ? 4 : Math.min(12, Math.abs(Math.floor(Math.log10(usd))) + 2);
  return '$' + usd.toFixed(digits);
}

export function lamportsToUsd(lamports: bigint | number, solUsd: number | null | undefined): number | null {
  if (solUsd == null || !Number.isFinite(solUsd) || solUsd <= 0) return null;
  return (Number(lamports) / 1e9) * solUsd;
}

export function tokensToUsd(rawAmount: bigint | number, priceUsd: number | null | undefined): number | null {
  if (priceUsd == null || !Number.isFinite(priceUsd) || priceUsd <= 0) return null;
  return (Number(rawAmount) / 1e6) * priceUsd;
}

export function fmtUsdAmount(usd: number | null | undefined): string {
  if (usd == null || !Number.isFinite(usd) || usd <= 0) return '—';
  const digits = usd >= 1 ? 2 : usd >= 0.01 ? 4 : 6;
  return '$' + usd.toFixed(digits);
}
