export const WSOL_MINT = 'So11111111111111111111111111111111111111112';
const TTL = 24 * 60 * 60 * 1000;
let cache: { price: number; at: number } | null = null;

export async function getSolUsd(): Promise<number | null> {
  if (cache && Date.now() - cache.at < TTL) return cache.price;
  const signal = () => AbortSignal.timeout(3_000);
  const sources: Array<() => Promise<number | null>> = [
    async () => {
      const r = await fetch(`https://lite-api.jup.ag/price/v3?ids=${WSOL_MINT}`, { next: { revalidate: 86_400 }, headers: { Accept: 'application/json' }, signal: signal() });
      if (!r.ok) return null;
      const j = (await r.json()) as Record<string, { usdPrice?: number }>;
      const p = Number(j?.[WSOL_MINT]?.usdPrice);
      return Number.isFinite(p) && p > 0 ? p : null;
    },
    async () => {
      const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd', { next: { revalidate: 86_400 }, headers: { Accept: 'application/json' }, signal: signal() });
      if (!r.ok) return null;
      const j = (await r.json()) as { solana?: { usd?: number } };
      const p = Number(j?.solana?.usd);
      return Number.isFinite(p) && p > 0 ? p : null;
    },
    async () => {
      const r = await fetch('https://api.binance.com/api/v3/ticker/price?symbol=SOLUSDT', { next: { revalidate: 86_400 }, headers: { Accept: 'application/json' }, signal: signal() });
      if (!r.ok) return null;
      const j = (await r.json()) as { price?: string };
      const p = Number(j?.price);
      return Number.isFinite(p) && p > 0 ? p : null;
    },
  ];
  for (const s of sources) {
    try {
      const p = await s();
      if (p != null) { cache = { price: p, at: Date.now() }; return p; }
    } catch { /* next */ }
  }
  return cache?.price ?? null;
}