import { NextResponse } from 'next/server';
import { Connection, PublicKey } from '@solana/web3.js';
import { DEFAULT_NETWORK, NETWORKS, isNetworkId } from '@/lib/networks';
import { getSolUsd, WSOL_MINT } from '@/lib/sol-usd';

export const maxDuration = 30;

const WSOL = WSOL_MINT;
const INTERVALS: Record<string, number> = { '1s': 1, '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };

// Swap deltas must be read from the POOL VAULTS only. Summing every account's balance
// gives ~0 for a plain swap (trader and vault move in opposite directions), which is
// why the chart used to stay empty even right after a buy.
const CP_AMM = new PublicKey('cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG');
const DBC = new PublicKey('dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN');
const VAULT_OWNERS = new Set<string>([
  PublicKey.findProgramAddressSync([Buffer.from('pool_authority')], CP_AMM)[0].toBase58(),
  PublicKey.findProgramAddressSync([Buffer.from('pool_authority')], DBC)[0].toBase58(),
  PublicKey.findProgramAddressSync([Buffer.from('vault_authority')], DBC)[0].toBase58(),
]);

type Candle = { time: number; open: number; high: number; low: number; close: number; volumeUsd: number };
const cache = new Map<string, { at: number; candles: Candle[]; lastPriceUsd: number | null }>();
const TTL = 60_000;

/** 从池子成交历史重建 OHLC（USD 计价）。每笔 swap 用 pre/post token balance 差推单价。 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const pool = url.searchParams.get('pool') ?? '';
  const mint = url.searchParams.get('mint') ?? '';
  const interval = url.searchParams.get('interval') ?? '1d';
  const netParam = url.searchParams.get('net');
  const net = netParam && isNetworkId(netParam) ? netParam : DEFAULT_NETWORK;
  const step = INTERVALS[interval] ?? 300;
  if (!pool || !mint) return NextResponse.json({ candles: [], error: 'pool & mint required' }, { status: 400 });

  const key = `${net}:${pool}:${mint}:${interval}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return NextResponse.json({ candles: hit.candles.map((k) => ({ ...k, volume: k.volumeUsd })), lastPriceUsd: hit.lastPriceUsd, cached: true });

  try {
    const conn = new Connection(NETWORKS[net].rpc, 'confirmed');
    const solUsd = await getSolUsd();
    const sigs = await conn.getSignaturesForAddress(new PublicKey(pool), { limit: 300 });
    const txs = await Promise.all(
      sigs.map((s) => conn.getParsedTransaction(s.signature, { maxSupportedTransactionVersion: 0 }).catch(() => null)),
    );
    const points: { t: number; priceUsd: number; volUsd: number }[] = [];
    for (const tx of txs) {
      if (!tx?.meta || !tx.blockTime) continue;
      const pre = (tx.meta.preTokenBalances ?? []).filter((b) => b.owner && (VAULT_OWNERS.has(b.owner) || b.owner === pool));
      const post = (tx.meta.postTokenBalances ?? []).filter((b) => b.owner && (VAULT_OWNERS.has(b.owner) || b.owner === pool));
      const sum = (arr: typeof pre, m: string) => arr.filter((b) => b.mint === m).reduce((a, b) => a + Number(b.uiTokenAmount.amount), 0);
      const dSol = (sum(post, WSOL) - sum(pre, WSOL)) / 1e9;
      // 目标币小数位从金库余额里取
      const tb = post.find((b) => b.mint === mint) ?? pre.find((b) => b.mint === mint);
      const dec = tb?.uiTokenAmount.decimals ?? 6;
      const dTok = (sum(post, mint) - sum(pre, mint)) / 10 ** dec;
      // a swap moves the two vaults in opposite directions; same-sign = add/remove liquidity
      if (dSol === 0 || dTok === 0 || dSol * dTok > 0) continue;
      const priceSol = Math.abs(dSol) / Math.abs(dTok);
      const priceUsd = solUsd != null ? priceSol * solUsd : priceSol;
      points.push({ t: tx.blockTime, priceUsd, volUsd: Math.abs(dSol) * (solUsd ?? 1) });
    }
    points.sort((a, b) => a.t - b.t);
    const buckets = new Map<number, Candle>();
    // 单点成交也要有完整蜡烛实体：开盘沿用上一笔收盘（carry），否则 O=H=L=C 画出来是一截横线。
    let prevClose: number | null = null;
    for (const p of points) {
      const bt = Math.floor(p.t / step) * step;
      const c = buckets.get(bt);
      if (!c) {
        const open = prevClose ?? p.priceUsd;
        buckets.set(bt, { time: bt, open, high: Math.max(open, p.priceUsd), low: Math.min(open, p.priceUsd), close: p.priceUsd, volumeUsd: p.volUsd });
      } else { c.high = Math.max(c.high, p.priceUsd); c.low = Math.min(c.low, p.priceUsd); c.close = p.priceUsd; c.volumeUsd += p.volUsd; }
      prevClose = p.priceUsd;
    }
    const sorted = [...buckets.values()].sort((a, b) => a.time - b.time);
    // 补空桶：没有成交的时间段用上一收盘画平 candle，让走势连续（否则稀疏成交是一截截悬空横线）
    let candles: Candle[] = sorted;
    if (sorted.length > 1) {
      const span = (sorted[sorted.length - 1].time - sorted[0].time) / step;
      if (span <= 1500) {
        const filled: Candle[] = [];
        let prev = sorted[0];
        for (let t = sorted[0].time; t <= sorted[sorted.length - 1].time; t += step) {
          const hit = buckets.get(t);
          if (hit) { filled.push(hit); prev = hit; }
          else filled.push({ time: t, open: prev.close, high: prev.close, low: prev.close, close: prev.close, volumeUsd: 0 });
        }
        candles = filled;
      }
    }
    const lastPriceUsd = points.length ? points[points.length - 1].priceUsd : null;
    cache.set(key, { at: Date.now(), candles, lastPriceUsd });
    return NextResponse.json({ candles: candles.map((k) => ({ ...k, volume: k.volumeUsd })), lastPriceUsd, solUsd, unit: solUsd != null ? 'USD' : 'SOL' });
  } catch (e) {
    return NextResponse.json({ candles: [], error: (e as Error).message }, { status: 502 });
  }
}