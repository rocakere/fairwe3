'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useConnection } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { dict, type Lang } from '@/lib/i18n';
import { fmtUsd, fmtUsdAmount } from '@/lib/usd';
import { useNetwork } from '@/components/solana-provider';
import TradePanel from '@/components/trade-panel';
import PriceChart from '@/components/price-chart';

type Pool = {
  pool: string; mint: string; creator: string; name: string; symbol: string; image: string; uri: string;
  quoteReserve: number; baseReserve: number; threshold: number; progress: number; isMigrated: boolean;
  activationPoint: number; isMother: boolean; priceSol: number; priceUsd: number | null; dammPool: string;
  dammQuoteReserve?: number | null;
};
type Payload = { net: string; ok: boolean; fairMint: string; fairPool: string; dbcConfig: string; pools: Pool[]; solUsd: number | null };
type Candle = { time: number; open: number; high: number; low: number; close: number; volumeUsd: number; volume?: number };

const INTERVALS = ['1s', '1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'] as const;
const sol = (l: number, d = 3) => (l / 1e9).toFixed(d);

export default function TokenDetail({ mint, lang }: { mint: string; lang: Lang }) {
  const t = dict[lang];
  const { network } = useNetwork();
  const { connection } = useConnection();
  const [data, setData] = useState<Payload | null>(null);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [interval, setInterval] = useState<(typeof INTERVALS)[number]>('1d');
  const [logScale, setLogScale] = useState(false);
  const [supply, setSupply] = useState<number | null>(null);
  const [trade, setTrade] = useState(false);
  const [copied, setCopied] = useState(false);

  const pool = useMemo(() => data?.pools.find((p) => p.mint === mint) ?? null, [data, mint]);

  const load = useCallback(() => {
    fetch(`/api/pools?net=${network.id}`).then((r) => r.json()).then(setData).catch(() => setData(null));
  }, [network.id]);
  useEffect(() => { load(); const id = window.setInterval(load, 45_000); return () => window.clearInterval(id); }, [load]);

  useEffect(() => {
    connection.getParsedAccountInfo(new PublicKey(mint)).then((r) => {
      const info = (r.value?.data as { parsed?: { info?: { supply?: string; decimals?: number } } })?.parsed?.info;
      if (info?.supply != null) setSupply(Number(info.supply) / 10 ** (info.decimals ?? 6));
    }).catch(() => setSupply(null));
  }, [connection, mint]);

  const loadCandles = useCallback(() => {
    if (!pool) return;
    const p = pool.isMigrated && pool.dammPool ? pool.dammPool : pool.pool;
    const u = `/api/candles?pool=${p}&mint=${mint}&interval=${interval}&net=${network.id}`;
    fetch(u).then((r) => r.json()).then(async (d) => {
      // 公共 RPC 偶发限流返回空：退避重试最多 3 次，别把有成交的池画成"还没有成交"。
      for (let i = 0; i < 3 && !d.candles?.length; i++) { await new Promise((r) => setTimeout(r, 1500 * (i + 1))); d = await (await fetch(u)).json(); }
      setCandles(d.candles ?? []);
    }).catch(() => setCandles([]));
  }, [pool, mint, interval, network.id]);
  useEffect(() => { loadCandles(); const id = window.setInterval(loadCandles, 60_000); return () => window.clearInterval(id); }, [loadCandles]);

  const explorer = (addr: string, kind: 'account' | 'token') =>
    `https://solscan.io/${kind}/${addr}${network.id === 'mainnet' ? '' : '?cluster=devnet'}`;
  const copy = () => { navigator.clipboard?.writeText(mint); setCopied(true); setTimeout(() => setCopied(false), 1500); };

  const priceUsd = pool?.priceUsd ?? null;
  const marketCap = priceUsd != null && supply != null ? priceUsd * supply : null;
  // 毕业后流动性用 DAMM 池实时 SOL 储备；曲线 quoteReserve 迁移后冻结，不能再用
  const liqReserve: number = (pool?.isMigrated && pool.dammQuoteReserve != null ? pool.dammQuoteReserve : pool?.quoteReserve) ?? 0;
  const liqUsd = data?.solUsd != null && pool ? (liqReserve / 1e9) * data.solUsd : null;
  const L = lang === 'en'
    ? { price: 'Price', cap: 'Market cap', liq: 'Liquidity', supply: 'Supply', poolSupply: 'Pool supply', progress: 'Curve progress', chart: 'Price chart', noData: 'No trades yet — chart appears after the first swap.', buy: 'Buy / Sell', migrated: 'Migrated', live: 'Live', mother: 'Mother', copy: 'Copy', copied: 'Copied', back: '← Explore', updated: 'Updated', time: 'Time', open: 'O', high: 'H', low: 'L', close: 'C', vol: 'Vol', chg: 'Chg', log: 'Log', linear: 'Linear' }
    : { price: '价格', cap: '市值', liq: '流动性', supply: '总量', poolSupply: '池内供应', progress: '曲线进度', chart: '价格 K 线', noData: '还没有成交——首笔 swap 后这里会出现 K 线。', buy: '买入 / 卖出', migrated: '已迁移', live: '曲线中', mother: '母币', copy: '复制', copied: '已复制', back: '← 代币广场', updated: '更新于', time: '时间', open: '开', high: '高', low: '低', close: '收', vol: '成交量', chg: '涨跌幅', log: '对数', linear: '线性' };
  if (!pool) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-14">
        <div className="text-sm text-black/50">{lang === 'en' ? 'Reading chain…' : '正在读取链上数据…'}</div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <a href={lang === 'en' ? '/en/explore' : '/explore'} className="text-xs font-semibold text-purple-700 underline">{L.back}</a>

      {/* 头部：logo / 名 / 符号 / mint / 状态 */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {pool.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pool.image} alt={pool.name} className="h-12 w-12 rounded-full border border-black/10 object-cover" />
        ) : (
          <div className="h-12 w-12 rounded-full border border-black/10 bg-purple-100 text-center text-xs leading-[48px] text-purple-700">{pool.symbol.slice(0, 3)}</div>
        )}
        <div className="min-w-0 flex-1 text-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="truncate text-xl font-bold text-black">{pool.name}</span>
            <span className="text-sm text-black/40">${pool.symbol}</span>
            {pool.isMother && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">{L.mother}</span>}
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${pool.isMigrated ? 'bg-emerald-100 text-emerald-700' : 'bg-purple-100 text-purple-700'}`}>{pool.isMigrated ? L.migrated : L.live}</span>
          </div>
          <button onClick={copy} className="mt-1 font-mono text-[13px] text-black/60 underline">
            {mint.slice(0, 8)}…{mint.slice(-8)} {copied ? L.copied : L.copy}
          </button>
        </div>
        <div className="ml-auto text-right">
          <div className="text-2xl font-bold text-black">{fmtUsd(priceUsd)}</div>
          <div className="text-[11px] text-black/40">{pool.priceSol.toFixed(9)} SOL</div>
        </div>
      </div>

      {/* 资料统计 */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          [L.cap, fmtUsdAmount(marketCap)],
          [L.liq, fmtUsdAmount(liqUsd)],
          [L.supply, supply != null ? supply.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '—'],
          [L.poolSupply, (pool.baseReserve / 1e6).toLocaleString(undefined, { maximumFractionDigits: 0 })],
          [L.progress, `${Math.round(pool.progress * 100)}%`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-black/10 bg-white/70 px-3 py-2">
            <div className="text-[10px] text-black/45">{k}</div>
            <div className="mt-0.5 truncate text-sm font-semibold text-black">{v}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* K 线 */}
        <div className="rounded-xl border border-black/10 bg-white/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold text-black">{L.chart}</div>
            <div className="flex flex-wrap items-center gap-1">
              {INTERVALS.map((iv) => (
                <button key={iv} onClick={() => setInterval(iv)}
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold ${interval === iv ? 'bg-purple-700 text-white' : 'text-black/50 hover:bg-black/5'}`}>
                  {iv}
                </button>
              ))}
              <button onClick={() => setLogScale((v) => !v)}
                className="ml-1 rounded border border-black/15 px-2 py-0.5 text-[11px] font-semibold text-black/60 hover:bg-black/5">
                {logScale ? L.linear : L.log}
              </button>
            </div>
          </div>
          <div className="mt-3">
            <PriceChart candles={candles} interval={interval} logScale={logScale} lang={lang} />
          </div>
          {candles.length === 0 && <div className="mt-2 text-xs text-black/45">{L.noData}</div>}
        </div>

        {/* 买卖 + 链接 */}
        <div className="space-y-4">
          <button onClick={() => setTrade(true)}
            className={`w-full rounded-lg py-2 text-sm font-semibold text-white ${pool.isMigrated ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-purple-700 hover:bg-purple-800'}`}>
            {L.buy}
          </button>
          <div className="rounded-xl border border-black/10 bg-white/70 p-4 text-[11px] leading-6">
            <div className="flex justify-between"><span className="text-black/45">{lang === 'en' ? 'Pool' : '池子'}</span>
              <a className="font-mono text-purple-700 underline" target="_blank" rel="noreferrer" href={explorer(pool.isMigrated && pool.dammPool ? pool.dammPool : pool.pool, 'account')}>{(pool.isMigrated && pool.dammPool ? pool.dammPool : pool.pool).slice(0, 6)}…</a></div>
            <div className="flex justify-between"><span className="text-black/45">Mint</span>
              <a className="font-mono text-purple-700 underline" target="_blank" rel="noreferrer" href={explorer(mint, 'token')}>{mint.slice(0, 6)}…</a></div>
            <div className="flex justify-between"><span className="text-black/45">{lang === 'en' ? 'Raised' : '已募'}</span><span className="text-black/70">{sol(pool.quoteReserve)} / {sol(pool.threshold || pool.quoteReserve, 2)} SOL</span></div>
          </div>
        </div>
      </div>

      {trade && data && (
        <TradePanel
          pool={pool.pool} mint={pool.mint} dbcConfig={data.dbcConfig}
          kind={pool.isMigrated && pool.dammPool ? 'damm' : 'curve'} dammPool={pool.dammPool}
          solUsd={data.solUsd ?? null} priceUsd={pool.priceUsd ?? null} name={pool.name} symbol={pool.symbol}
          lang={lang === 'en' ? 'en' : 'zh'} onClose={() => setTrade(false)} onDone={() => { setTrade(false); load(); loadCandles(); }}
        />
      )}
    </main>
  );
}