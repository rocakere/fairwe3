'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtUsdAmount } from '@/lib/usd';

export type Candle = { time: number; open: number; high: number; low: number; close: number; volumeUsd: number; volume?: number; volumeTok?: number; volumeSol?: number };

const UP = '#0ecb81', DOWN = '#f6465d';
const MA_COLORS = ['#f0b90b', '#e040fb', '#2962ff'];
const fmtPrice = (p: number) => (p >= 1 ? p.toFixed(4) : p.toPrecision(6));
const num = (v: number | null | undefined, d = 2) => (v == null || !Number.isFinite(v) ? '—' : v.toFixed(d));
const fmtVol = (v: number) => (v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(2) + 'K' : v.toFixed(2));
const fmtTime = (t: number) => { const d = new Date(t * 1000); const p = (n: number) => String(n).padStart(2, '0'); return `${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };

// ---- 指标 ----
function ema(vals: number[], n: number): (number | null)[] {
  const k = 2 / (n + 1);
  const out: (number | null)[] = [];
  let prev: number | null = null;
  vals.forEach((v, i) => {
    if (i < n - 1) { out.push(null); return; }
    if (prev == null) prev = vals.slice(0, n).reduce((a, b) => a + b, 0) / n;
    else prev = v * k + prev * (1 - k);
    out.push(prev);
  });
  return out;
}
function sma(vals: (number | null)[], n: number): (number | null)[] {
  return vals.map((_, i) => {
    if (i < n - 1) return null;
    const w = vals.slice(i - n + 1, i + 1);
    if (w.some((x) => x == null)) return null;
    return (w as number[]).reduce((a, b) => a + b, 0) / n;
  });
}
function macd(close: number[]) {
  const e12 = ema(close, 12), e26 = ema(close, 26);
  const diff = close.map((_, i) => (e12[i] == null || e26[i] == null ? null : (e12[i] as number) - (e26[i] as number)));
  // DEA = DIFF 的 9 日 EMA（从第一个非空 DIFF 起算）
  const dea: (number | null)[] = [];
  const k = 2 / 10;
  let prev: number | null = null;
  let seen = 0;
  let seedSum = 0;
  diff.forEach((d) => {
    if (d == null) { dea.push(null); return; }
    seen++;
    if (seen < 9) { seedSum += d; dea.push(null); return; }
    if (seen === 9) { seedSum += d; prev = seedSum / 9; dea.push(prev); return; }
    prev = d * k + (prev as number) * (1 - k);
    dea.push(prev);
  });
  const stick = diff.map((d, i) => (d == null || dea[i] == null ? null : 2 * (d - (dea[i] as number))));
  return { diff, dea, stick };
}
function kdj(cs: Candle[]) {
  const K: (number | null)[] = [], D: (number | null)[] = [], J: (number | null)[] = [];
  let pk = 50, pd = 50;
  cs.forEach((c, i) => {
    if (i < 8) { K.push(null); D.push(null); J.push(null); return; }
    const w = cs.slice(i - 8, i + 1);
    const hh = Math.max(...w.map((x) => x.high));
    const ll = Math.min(...w.map((x) => x.low));
    const rsv = hh === ll ? 50 : ((c.close - ll) / (hh - ll)) * 100;
    pk = (2 / 3) * pk + (1 / 3) * rsv;
    pd = (2 / 3) * pd + (1 / 3) * pk;
    K.push(pk); D.push(pd); J.push(3 * pk - 2 * pd);
  });
  return { K, D, J };
}

const PANE_H = [320, 70, 70, 70];

export default function PriceChart({ candles, interval, logScale }: { candles: Candle[]; interval: string; logScale: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState<number | null>(null);
  const [offsets, setOffsets] = useState<number[]>([0, 320, 390, 460]);

  const ind = useMemo(() => {
    const close = candles.map((c) => c.close);
    return {
      ma: [5, 10, 20].map((n) => sma(close, n)),
      macd: macd(close),
      kdj: kdj(candles),
    };
  }, [candles]);

  useEffect(() => {
    let chart: { remove: () => void; panes: () => { getHeight: () => number }[] } | null = null;
    let ro: ResizeObserver | null = null;
    let dead = false;
    (async () => {
      const lc = await import('lightweight-charts');
      const el = chartRef.current;
      if (!el || dead) return;
      el.innerHTML = '';
      const total = PANE_H.reduce((a, b) => a + b, 0);
      const c = lc.createChart(el, {
        height: total,
        layout: {
          background: { type: lc.ColorType.Solid, color: 'transparent' },
          textColor: '#666',
          attributionLogo: false,
          panes: { separatorColor: 'rgba(0,0,0,0.08)', enableResize: false },
        },
        grid: { vertLines: { color: 'rgba(0,0,0,0.04)' }, horzLines: { color: 'rgba(0,0,0,0.04)' } },
        rightPriceScale: { borderVisible: false, mode: logScale ? 1 : 0 },
        timeScale: {
          borderVisible: false, timeVisible: true, rightOffset: 5,
          secondsVisible: interval === '1s' || interval === '1m',
          tickMarkFormatter: (t: unknown) => {
            const d = new Date((t as number) * 1000);
            const p = (n: number) => String(n).padStart(2, '0');
            return `${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
          },
        },
        crosshair: {
          mode: lc.CrosshairMode.Normal,
          vertLine: { labelBackgroundColor: '#555' },
          horzLine: { labelBackgroundColor: '#555' },
        },
      });
      const T = (t: number) => t as never;
      // pane0 主图
      const candle = c.addSeries(lc.CandlestickSeries, {
        upColor: UP, downColor: DOWN, borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN,
        priceFormat: { type: 'custom', formatter: fmtPrice, minMove: 1e-12 },
        priceLineVisible: true, priceLineStyle: lc.LineStyle.Dashed, lastValueVisible: true,
      }, 0);
      candle.setData(candles.map((k) => ({ time: T(k.time), open: k.open, high: k.high, low: k.low, close: k.close })));
      ind.ma.forEach((arr, i) => {
        const s = c.addSeries(lc.LineSeries, { color: MA_COLORS[i], lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, 0);
        s.setData(arr.map((v, j) => (v == null ? null : { time: T(candles[j].time), value: v })).filter(Boolean) as never);
      });
      // pane1 成交量
      const vol = c.addSeries(lc.HistogramSeries, { priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false }, 1);
      vol.setData(candles.map((k) => ({ time: T(k.time), value: k.volumeTok ?? k.volume ?? k.volumeUsd, color: k.close >= k.open ? 'rgba(14,203,129,0.55)' : 'rgba(246,70,93,0.55)' })));
      c.priceScale('right', 1).applyOptions({ scaleMargins: { top: 0.15, bottom: 0 } });
      // pane2 MACD
      const stick = c.addSeries(lc.HistogramSeries, { priceLineVisible: false, lastValueVisible: false, priceFormat: { type: 'custom', formatter: (v: number) => num(v, 2), minMove: 1e-9 } }, 2);
      stick.setData(ind.macd.stick.map((v, j) => (v == null ? null : { time: T(candles[j].time), value: v, color: v >= 0 ? 'rgba(14,203,129,0.6)' : 'rgba(246,70,93,0.6)' })).filter(Boolean) as never);
      const diff = c.addSeries(lc.LineSeries, { color: '#f0b90b', lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, 2);
      diff.setData(ind.macd.diff.map((v, j) => (v == null ? null : { time: T(candles[j].time), value: v })).filter(Boolean) as never);
      const dea = c.addSeries(lc.LineSeries, { color: '#e040fb', lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, 2);
      dea.setData(ind.macd.dea.map((v, j) => (v == null ? null : { time: T(candles[j].time), value: v })).filter(Boolean) as never);
      c.priceScale('right', 2).applyOptions({ scaleMargins: { top: 0.15, bottom: 0.1 } });
      // pane3 KDJ
      const kdjColors = ['#f0b90b', '#e040fb', '#2962ff'];
      [ind.kdj.K, ind.kdj.D, ind.kdj.J].forEach((arr, i) => {
        const s = c.addSeries(lc.LineSeries, { color: kdjColors[i], lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, 3);
        s.setData(arr.map((v, j) => (v == null ? null : { time: T(candles[j].time), value: v })).filter(Boolean) as never);
      });
      c.priceScale('right', 3).applyOptions({ scaleMargins: { top: 0.1, bottom: 0.1 } });
      // 窗格高度
      c.panes().forEach((p, i) => { if (PANE_H[i]) (p as unknown as { setHeight: (h: number) => void }).setHeight(PANE_H[i]); });
      const measure = () => {
        let acc = 0;
        setOffsets(c.panes().map((p) => { const o = acc; acc += p.getHeight(); return o; }));
      };
      measure();
      c.timeScale().fitContent();
      c.subscribeCrosshairMove((p: { logical?: number | null }) => {
        setIdx(p?.logical == null ? null : Math.max(0, Math.min(candles.length - 1, Math.round(p.logical))));
      });
      ro = new ResizeObserver(() => { c.applyOptions({ width: el.clientWidth }); measure(); });
      ro.observe(el);
      chart = c as never;
    })();
    return () => { dead = true; ro?.disconnect(); chart?.remove(); };
  }, [candles, ind, interval, logScale]);

  const i = idx ?? candles.length - 1;
  const k = candles[i];
  const chg = k && k.open > 0 ? ((k.close - k.open) / k.open) * 100 : null;
  const legend = 'pointer-events-none absolute left-2 z-10 flex flex-wrap gap-x-2 text-[10px] leading-4';

  return (
    <div ref={wrapRef} className="relative w-full">
      <div ref={chartRef} className="w-full" style={{ height: PANE_H.reduce((a, b) => a + b, 0) }} />
      {k && (
        <>
          <div className={legend} style={{ top: offsets[0] + 2 }}>
            {ind.ma.map((arr, n) => (
              <span key={n} style={{ color: MA_COLORS[n] }}>MA{[5, 10, 20][n]}: {num(arr[i], 6)}</span>
            ))}
          </div>
          <div className={legend} style={{ top: offsets[0] + 18 }}>
            <span className="text-black/55">Time <b className="text-black/80">{fmtTime(k.time)}</b></span>
            <span className="text-black/55">Turnover <b className="text-black/80">{fmtUsdAmount(k.volumeUsd)}</b></span>
            <span className="text-black/55">Vol <b className="text-black/80">{fmtVol(k.volumeTok ?? 0)}</b></span>
            <span className="text-black/55">Price <b className="text-black/80">{fmtPrice(k.close)}</b></span>
            <span className="text-black/55">High <b className="text-black/80">{fmtPrice(k.high)}</b></span>
            <span className="text-black/55">Low <b className="text-black/80">{fmtPrice(k.low)}</b></span>
            {chg != null && <span style={{ color: chg >= 0 ? UP : DOWN }}>Chg {chg >= 0 ? '+' : ''}{chg.toFixed(2)}%</span>}
          </div>
          <div className={legend} style={{ top: offsets[1] + 2 }}>
            <span className="text-black/55">Vol <b style={{ color: k.close >= k.open ? UP : DOWN }}>{fmtVol(k.volumeTok ?? 0)}</b></span>
            <span className="text-black/45">({fmtUsdAmount(k.volumeUsd)})</span>
          </div>
          <div className={legend} style={{ top: offsets[2] + 2 }}>
            <span className="text-black/45">MACD(12,26,9)</span>
            <span style={{ color: '#f0b90b' }}>DIFF: {num(ind.macd.diff[i], 4)}</span>
            <span style={{ color: '#e040fb' }}>DEA: {num(ind.macd.dea[i], 4)}</span>
            <span style={{ color: (ind.macd.stick[i] ?? 0) >= 0 ? UP : DOWN }}>STICK: {num(ind.macd.stick[i], 4)}</span>
          </div>
          <div className={legend} style={{ top: offsets[3] + 2 }}>
            <span className="text-black/45">KDJ(9,3,3)</span>
            <span style={{ color: '#f0b90b' }}>K: {num(ind.kdj.K[i], 1)}</span>
            <span style={{ color: '#e040fb' }}>D: {num(ind.kdj.D[i], 1)}</span>
            <span style={{ color: '#2962ff' }}>J: {num(ind.kdj.J[i], 1)}</span>
          </div>
        </>
      )}
    </div>
  );
}