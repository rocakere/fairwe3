/**
 * SOL/USD 单一来源（Jupiter lite-api price v3，SOL/USDC 口径），CoinGecko / Binance 兜底。
 * 旧的 price.jup.ag/v6 已下线会让 solUsd 恒 null、全站单价退回 SOL —— 统一走这里。
 * 进程内缓存 24h；fetch 带 next.revalidate 让 Next 再兜一层。
 */
export const WSOL_MINT = 'So11111111111111111111111111111111111111112';
const TTL = 24 * 60 * 60 * 1000;
let cache: { price: number; at: number } | null = null;

export async function getSolUsd(): Promise<number | null> {
  if (cache && Date.now() - cache.at < TTL) return cache.price;
  // 三路兜底都必须带超时：/api/pools 把它放进了 Promise.all，任何一路挂住都会拖死整条路由。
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