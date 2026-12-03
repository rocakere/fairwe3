import { NextResponse } from 'next/server';
import { Connection, PublicKey } from '@solana/web3.js';
import { DEFAULT_NETWORK, NETWORKS, isNetworkId, rpcEndpointFor } from '@/lib/networks';
import { getSolUsd, WSOL_MINT } from '@/lib/sol-usd';
import { capMap, clientIp, rateLimited } from '@/lib/api-guard';

export const maxDuration = 60;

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

type Candle = { time: number; open: number; high: number; low: number; close: number; volumeUsd: number; volumeTok: number; volumeSol: number };
type Point = { t: number; priceUsd: number; volUsd: number; volTok: number; volSol: number };
const candleCache = new Map<string, { at: number; candles: Candle[]; lastPriceUsd: number | null }>();
// 成交点按池缓存（与周期无关），切周期不再重复扫链；RPC 抖动时回退 stale，避免整图变空。
const pointsCache = new Map<string, { at: number; points: Point[]; solUsd: number | null }>();
const TTL = 120_000;
const STALE = 10 * 60_000;
// G2：池 owner 核验结果缓存（10 分钟），防每请求一次 RPC；Map 全部带上限防无界增长。
const ownerCache = new Map<string, { at: number; ok: boolean }>();
const OWNER_TTL = 10 * 60_000;
const CACHE_MAX = 300;

async function poolOwnerOk(conn: Connection, pool: string): Promise<boolean> {
  const hit = ownerCache.get(pool);
  if (hit && Date.now() - hit.at < OWNER_TTL) return hit.ok;
  const acc = await conn.getAccountInfo(new PublicKey(pool));
  const ok = !!acc && (acc.owner.equals(CP_AMM) || acc.owner.equals(DBC));
  ownerCache.set(pool, { at: Date.now(), ok });
  capMap(ownerCache, CACHE_MAX);
  return ok;
}

async function fetchPoints(conn: Connection, pool: string, mint: string, solUsd: number | null): Promise<Point[]> {
  const sigs = await conn.getSignaturesForAddress(new PublicKey(pool), { limit: 100 });
  const txs: (Awaited<ReturnType<Connection['getParsedTransaction']>> | null)[] = [];
  // 限并发 6 + 失败补一次：公共 devnet RPC 高并发 getParsedTransaction 会 429→整图空；
  // 关掉 web3 内置 429 长退避（会拖爆 maxDuration），改由 stale 回退 + 前端重试兜底。
  for (let i = 0; i < sigs.length; i += 6) {
    const batch = sigs.slice(i, i + 6);
    const got = await Promise.all(batch.map((s) => conn.getParsedTransaction(s.signature, { maxSupportedTransactionVersion: 0 }).catch(() => null)));
    for (let j = 0; j < got.length; j++) {
      if (got[j] == null) got[j] = await conn.getParsedTransaction(batch[j].signature, { maxSupportedTransactionVersion: 0 }).catch(() => null);
      txs.push(got[j]);
    }
  }
  const points: Point[] = [];
  for (const tx of txs) {
    if (!tx?.meta || !tx.blockTime) continue;
    const pre = (tx.meta.preTokenBalances ?? []).filter((b) => b.owner && (VAULT_OWNERS.has(b.owner) || b.owner === pool));
    const post = (tx.meta.postTokenBalances ?? []).filter((b) => b.owner && (VAULT_OWNERS.has(b.owner) || b.owner === pool));
    const sum = (arr: typeof pre, m: string) => arr.filter((b) => b.mint === m).reduce((a, b) => a + Number(b.uiTokenAmount.amount), 0);
    const dSol = (sum(post, WSOL) - sum(pre, WSOL)) / 1e9;
    const tb = post.find((b) => b.mint === mint) ?? pre.find((b) => b.mint === mint);
    const dec = tb?.uiTokenAmount.decimals ?? 6;
    const dTok = (sum(post, mint) - sum(pre, mint)) / 10 ** dec;
    if (dSol === 0 || dTok === 0 || dSol * dTok > 0) continue;
    const priceSol = Math.abs(dSol) / Math.abs(dTok);
    const priceUsd = solUsd != null ? priceSol * solUsd : priceSol;
    points.push({ t: tx.blockTime, priceUsd, volUsd: Math.abs(dSol) * (solUsd ?? 1), volTok: Math.abs(dTok), volSol: Math.abs(dSol) });
  }
  points.sort((a, b) => a.t - b.t);
  return points;
}

function bucketize(points: Point[], step: number): Candle[] {
  const buckets = new Map<number, Candle>();
  let prevClose: number | null = null;
  for (const p of points) {
    const bt = Math.floor(p.t / step) * step;
    const c = buckets.get(bt);
    if (!c) {
      const open = prevClose ?? p.priceUsd;
      buckets.set(bt, { time: bt, open, high: Math.max(open, p.priceUsd), low: Math.min(open, p.priceUsd), close: p.priceUsd, volumeUsd: p.volUsd, volumeTok: p.volTok, volumeSol: p.volSol });
    } else { c.high = Math.max(c.high, p.priceUsd); c.low = Math.min(c.low, p.priceUsd); c.close = p.priceUsd; c.volumeUsd += p.volUsd; c.volumeTok += p.volTok; c.volumeSol += p.volSol; }
    prevClose = p.priceUsd;
  }
  const sorted = [...buckets.values()].sort((a, b) => a.time - b.time);
  if (sorted.length > 1) {
    const span = (sorted[sorted.length - 1].time - sorted[0].time) / step;
    if (span <= 1500) {
      const filled: Candle[] = [];
      let prev = sorted[0];
      for (let t = sorted[0].time; t <= sorted[sorted.length - 1].time; t += step) {
        const hit = buckets.get(t);
        if (hit) { filled.push(hit); prev = hit; }
        else filled.push({ time: t, open: prev.close, high: prev.close, low: prev.close, close: prev.close, volumeUsd: 0, volumeTok: 0, volumeSol: 0 });
      }
      return filled;
    }
  }
  return sorted;
}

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
  // G2：pool/mint 必须是合法 pubkey，且池账户链上 owner 属于 CP-AMM / DBC，防任意地址扫链放大。
  try {
    new PublicKey(pool);
    new PublicKey(mint);
  } catch {
    return NextResponse.json({ candles: [], error: 'invalid pool/mint pubkey' }, { status: 400 });
  }
  if (await rateLimited(`candles:${clientIp(req)}`, 60, 60)) {
    return NextResponse.json({ candles: [], error: 'rate limited' }, { status: 429 });
  }
  const probeConn = new Connection(rpcEndpointFor(NETWORKS[net]), { commitment: 'confirmed', disableRetryOnRateLimit: true });
  if (!(await poolOwnerOk(probeConn, pool).catch(() => false))) {
    return NextResponse.json({ candles: [], error: 'pool not owned by CP-AMM/DBC' }, { status: 400 });
  }

  const key = `${net}:${pool}:${mint}:${interval}`;
  const hit = candleCache.get(key);
  if (hit && Date.now() - hit.at < TTL) return NextResponse.json({ candles: hit.candles.map((k) => ({ ...k, volume: k.volumeUsd })), lastPriceUsd: hit.lastPriceUsd, cached: true });

  const pk = `${net}:${pool}:${mint}`;
  const pc = pointsCache.get(pk);
  let points: Point[] | null = pc && Date.now() - pc.at < TTL ? pc.points : null;
  let solUsd: number | null = pc?.solUsd ?? null;
  if (!points) {
    try {
      const conn = new Connection(rpcEndpointFor(NETWORKS[net]), { commitment: 'confirmed', disableRetryOnRateLimit: true });
      solUsd = await getSolUsd();
      points = await fetchPoints(conn, pool, mint, solUsd);
      // 全 429 会扫出 0 点：有 stale 就用 stale，别把有成交的池缓存成空。
      if (!points.length && pc && Date.now() - pc.at < STALE) { points = pc.points; solUsd = pc.solUsd; }
      else pointsCache.set(pk, { at: Date.now(), points, solUsd });
      capMap(pointsCache, CACHE_MAX);
    } catch (e) {
      // RPC 抖动：有 stale 点就用 stale，绝不把有成交的池画成空图。
      if (pc && Date.now() - pc.at < STALE) { points = pc.points; solUsd = pc.solUsd; }
      else return NextResponse.json({ candles: [], error: (e as Error).message }, { status: 502 });
    }
  }
  const candles = bucketize(points, step);
  const lastPriceUsd = points.length ? points[points.length - 1].priceUsd : null;
  candleCache.set(key, { at: Date.now(), candles, lastPriceUsd });
  capMap(candleCache, CACHE_MAX);
  return NextResponse.json({ candles: candles.map((k) => ({ ...k, volume: k.volumeUsd })), lastPriceUsd, solUsd, unit: solUsd != null ? 'USD' : 'SOL' });
}