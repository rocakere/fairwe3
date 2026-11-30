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
  dammQuoteReserve?: number | null;
};
type Payload = { net: string; ok: boolean; fairMint: string; fairPool: string; dbcConfig: string; pools: Pool[]; solUsd: number | null };
type Candle = { time: number; open: number; high: number; low: number; close: number; volumeUsd: number; volume?: number };

const INTERVALS = ['1s', '1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'] as const;
const UP = '#0ecb81', DOWN = '#f6465d';
// 微价币高精度格式：>=1 保留 4 位，<1 用 6 位有效数字，避免 $0.000000765 被截成 $0.00
const fmtPrice = (p: number) => (p >= 1 ? p.toFixed(4) : p.toPrecision(6));
const ma = (cs: Candle[], n: number) => cs.map((_, i) => i < n - 1 ? null : { time: cs[i].time, value: cs.slice(i - n + 1, i + 1).reduce((a, k) => a + k.close, 0) / n }).filter(Boolean) as { time: number; value: number }[];
const sol = (l: number, d = 3) => (l / 1e9).toFixed(d);

export default function TokenDetail({ mint, lang }: { mint: string; lang: Lang }) {
  const t = dict[lang];
  const { network } = useNetwork();
  const { connection } = useConnection();
  const [data, setData] = useState<Payload | null>(null);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [interval, setInterval] = useState<(typeof INTERVALS)[number]>('1d');
  const [logScale, setLogScale] = useState(false);
  const [hover, setHover] = useState<Candle | null>(null);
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
    const u = `/api/candles?pool=${p}&mint=${mint}&interval=${interval}&net=${network.id}`;
    fetch(u).then((r) => r.json()).then(async (d) => {
      // 公共 RPC 偶发限流返回空：退避重试最多 3 次，别把有成交的池画成"还没有成交"。
      for (let i = 0; i < 3 && !d.candles?.length; i++) { await new Promise((r) => setTimeout(r, 1500 * (i + 1))); d = await (await fetch(u)).json(); }
      setCandles(d.candles ?? []);
    }).catch(() => setCandles([]));
  }, [pool, mint, interval, network.id]);
  useEffect(() => { loadCandles(); const id = window.setInterval(loadCandles, 60_000); return () => window.clearInterval(id); }, [loadCandles]);

  // K 线（lightweight-charts，客户端动态加载避免 SSR）。强制 Candlestick series，不依赖自动推断。
  useEffect(() => {
    let chart: { remove: () => void; unsubscribeCrosshairMove?: (h: never) => void } | null = null;
    let ro: ResizeObserver | null = null;
    let crosshairHandler: ((param: unknown) => void) | null = null;
    (async () => {
      const lc = await import('lightweight-charts');
      const el = chartRef.current;
      if (!el) return;
      el.innerHTML = '';
      const c = lc.createChart(el, {
        height: 380,
        layout: { background: { color: 'transparent' }, textColor: '#666' },
        grid: { vertLines: { color: 'rgba(0,0,0,0.05)' }, horzLines: { color: 'rgba(0,0,0,0.05)' } },
        rightPriceScale: { borderVisible: false, mode: logScale ? 1 : 0 },
        timeScale: { borderVisible: false, timeVisible: true, secondsVisible: interval === '1s' || interval === '1m' },
        crosshair: { mode: 0 },
      });
      // 微价币高精度：custom formatter + 极小 minMove，避免 $0.000000765 被显示成 $0.00
      const series = c.addCandlestickSeries({
        upColor: UP, downColor: DOWN, borderUpColor: UP, borderDownColor: DOWN,
        wickUpColor: UP, wickDownColor: DOWN,
        priceFormat: { type: 'custom', formatter: fmtPrice, minMove: 1e-12 },
      });
      series.setData(candles.map((k) => ({ time: k.time as never, open: k.open, high: k.high, low: k.low, close: k.close })));
      // MA5 / MA10 / MA20（OKX 式均线，替代旧的收盘紫线）
      const maSpecs: [number, string][] = [[5, '#f0b90b'], [10, '#e040fb'], [20, '#2962ff']];
      for (const [n, color] of maSpecs) {
        const s = c.addLineSeries({ color, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
        s.setData(ma(candles, n).map((p) => ({ time: p.time as never, value: p.value })));
      }
      // 成交量副图：涨绿跌粉
      const vol = c.addHistogramSeries({ priceFormat: { type: 'volume' }, priceScaleId: 'vol' });
      c.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      vol.setData(candles.map((k) => ({ time: k.time as never, value: k.volume ?? k.volumeUsd, color: k.close >= k.open ? 'rgba(14,203,129,0.45)' : 'rgba(246,70,93,0.45)' })));
      // 信息行：十字光标悬停哪根就显示哪根的开高低收/量/涨跌幅
      crosshairHandler = (param: unknown) => {
        const p = param as { time?: number; seriesData?: Map<unknown, unknown> };
        if (p?.time == null) { setHover(null); return; }
        const k = candles.find((x) => x.time === p.time);
        setHover(k ?? null);
      };
      c.subscribeCrosshairMove(crosshairHandler as never);
      c.timeScale().fitContent();
      ro = new ResizeObserver(() => c.applyOptions({ width: el.clientWidth }));
      ro.observe(el);
      chart = c as never;
    })();
    return () => { ro?.disconnect(); chart?.remove(); };
  }, [candles, logScale, interval]);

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
  const info = hover ?? candles[candles.length - 1] ?? null;
  const chg = info && info.open > 0 ? ((info.close - info.open) / info.open) * 100 : null;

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
          {info && (
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-black/55">
              <span>{L.time} {new Date(info.time * 1000).toLocaleString(lang === 'en' ? 'en-US' : 'zh-CN', { hour12: false })}</span>
              <span>{L.open} <b className="text-black/80">{fmtPrice(info.open)}</b></span>
              <span>{L.high} <b className="text-black/80">{fmtPrice(info.high)}</b></span>
              <span>{L.low} <b className="text-black/80">{fmtPrice(info.low)}</b></span>
              <span>{L.close} <b className="text-black/80">{fmtPrice(info.close)}</b></span>
              <span>{L.vol} <b className="text-black/80">{fmtUsdAmount(info.volume ?? info.volumeUsd)}</b></span>
              {chg != null && <span>{L.chg} <b style={{ color: chg >= 0 ? UP : DOWN }}>{chg >= 0 ? '+' : ''}{chg.toFixed(2)}%</b></span>}
            </div>
          )}
          <div ref={chartRef} className="mt-3 h-[380px] w-full" />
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