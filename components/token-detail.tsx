'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useConnection } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { dict, type Lang } from '@/lib/i18n';
import { fmtUsd, fmtUsdAmount } from '@/lib/usd';
import { useNetwork } from '@/components/solana-provider';
import TradePanel from '@/components/trade-panel';

type Pool = {
  pool: string; mint: string; creator: string; name: string; symbol: string; image: string; uri: string;
  quoteReserve: number; baseReserve: number; threshold: number; progress: number; isMigrated: boolean;
  activationPoint: number; isMother: boolean; priceSol: number; priceUsd: number | null; dammPool: string;
};
type Payload = { net: string; ok: boolean; fairMint: string; fairPool: string; dbcConfig: string; pools: Pool[]; solUsd: number | null };
type Candle = { time: number; open: number; high: number; low: number; close: number; volumeUsd: number };

const INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;
const sol = (l: number, d = 3) => (l / 1e9).toFixed(d);

export default function TokenDetail({ mint, lang }: { mint: string; lang: Lang }) {
  const t = dict[lang];
  const { network } = useNetwork();
  const { connection } = useConnection();
  const [data, setData] = useState<Payload | null>(null);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [interval, setInterval] = useState<(typeof INTERVALS)[number]>('5m');
  const [supply, setSupply] = useState<number | null>(null);
  const [trade, setTrade] = useState(false);
  const [copied, setCopied] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);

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
    fetch(`/api/candles?pool=${p}&mint=${mint}&interval=${interval}&net=${network.id}`)
      .then((r) => r.json()).then((d) => setCandles(d.candles ?? [])).catch(() => setCandles([]));
  }, [pool, mint, interval, network.id]);
  useEffect(() => { loadCandles(); const id = window.setInterval(loadCandles, 60_000); return () => window.clearInterval(id); }, [loadCandles]);

  // K 线（lightweight-charts，客户端动态加载避免 SSR）
  useEffect(() => {
    let chart: { remove: () => void } | null = null;
    let ro: ResizeObserver | null = null;
    (async () => {
      const lc = await import('lightweight-charts');
      const el = chartRef.current;
      if (!el) return;
      el.innerHTML = '';
      const c = lc.createChart(el, {
        height: 320,
        layout: { background: { color: 'transparent' }, textColor: '#666' },
        grid: { vertLines: { color: 'rgba(0,0,0,0.05)' }, horzLines: { color: 'rgba(0,0,0,0.05)' } },
        rightPriceScale: { borderVisible: false },
        timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false },
        crosshair: { mode: 0 },
      });
      const series = c.addCandlestickSeries({
        upColor: '#16a34a', downColor: '#dc2626', borderUpColor: '#16a34a', borderDownColor: '#dc2626',
        wickUpColor: '#16a34a', wickDownColor: '#dc2626',
      });
      series.setData(candles.map((k) => ({ time: k.time as never, open: k.open, high: k.high, low: k.low, close: k.close })));
      // 收盘连线：成交稀疏时蜡烛是一截截横线，用一条连续价格线把各点串起来（OKX 式连续走势）
      const line = c.addLineSeries({ color: '#7c3aed', lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
      line.setData(candles.map((k) => ({ time: k.time as never, value: k.close })));
      const vol = c.addHistogramSeries({ priceFormat: { type: 'volume' }, priceScaleId: 'vol' });
      c.priceScale('vol').applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
      vol.setData(candles.map((k) => ({ time: k.time as never, value: k.volumeUsd, color: k.close >= k.open ? 'rgba(22,163,74,0.35)' : 'rgba(220,38,38,0.35)' })));
      c.timeScale().fitContent();
      ro = new ResizeObserver(() => c.applyOptions({ width: el.clientWidth }));
      ro.observe(el);
      chart = c;
    })();
    return () => { ro?.disconnect(); chart?.remove(); };
  }, [candles]);

  const explorer = (addr: string, kind: 'account' | 'token') =>
    `https://solscan.io/${kind}/${addr}${network.id === 'mainnet' ? '' : '?cluster=devnet'}`;
  const copy = () => { navigator.clipboard?.writeText(mint); setCopied(true); setTimeout(() => setCopied(false), 1500); };

  const priceUsd = pool?.priceUsd ?? null;
  const marketCap = priceUsd != null && supply != null ? priceUsd * supply : null;
  const liqUsd = data?.solUsd != null && pool ? (pool.quoteReserve / 1e9) * data.solUsd : null;
  const L = lang === 'en'
    ? { price: 'Price', cap: 'Market cap', liq: 'Liquidity', supply: 'Supply', poolSupply: 'Pool supply', progress: 'Curve progress', chart: 'Price chart', noData: 'No trades yet — chart appears after the first swap.', buy: 'Buy / Sell', migrated: 'Migrated', live: 'Live', mother: 'Mother', copy: 'Copy', copied: 'Copied', back: '← Explore', updated: 'Updated' }
    : { price: '价格', cap: '市值', liq: '流动性', supply: '总量', poolSupply: '池内供应', progress: '曲线进度', chart: '价格 K 线', noData: '还没有成交——首笔 swap 后这里会出现 K 线。', buy: '买入 / 卖出', migrated: '已迁移', live: '曲线中', mother: '母币', copy: '复制', copied: '已复制', back: '← 代币广场', updated: '更新于' };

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
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-xl font-bold text-black">{pool.name}</span>
            <span className="text-sm text-black/40">${pool.symbol}</span>
            {pool.isMother && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">{L.mother}</span>}
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${pool.isMigrated ? 'bg-emerald-100 text-emerald-700' : 'bg-purple-100 text-purple-700'}`}>{pool.isMigrated ? L.migrated : L.live}</span>
          </div>
          <button onClick={copy} className="mt-1 font-mono text-[11px] text-black/50 underline">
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
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-black">{L.chart}</div>
            <div className="flex gap-1">
              {INTERVALS.map((iv) => (
                <button key={iv} onClick={() => setInterval(iv)}
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold ${interval === iv ? 'bg-purple-700 text-white' : 'text-black/50 hover:bg-black/5'}`}>
                  {iv}
                </button>
              ))}
            </div>
          </div>
          <div ref={chartRef} className="mt-3 h-[320px] w-full" />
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