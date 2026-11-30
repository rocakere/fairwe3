'use client';
import { useEffect, useState } from 'react';
import { fmtUsd } from '@/lib/usd';
import type { Lang } from '@/lib/i18n';

export type TickerPool = {
  mint: string;
  pool: string;
  dammPool: string;
  isMigrated: boolean;
  name: string;
  symbol: string;
  priceSol: number;
  priceUsd: number | null;
};

/**
 * 首页"已发币"动态栏：替代原来的 PRE-LAUNCH 徽章。
 * 币少（<=4）时静态平铺；币多时横向循环滚动（marquee）。
 * 涨跌幅由 /api/candles 的 1d 首开 vs 末收 现算，失败显示 —。
 */
export default function LaunchTicker({
  pools,
  lang,
  net,
}: {
  pools: TickerPool[];
  lang: Lang;
  net: string;
}) {
  const [chg, setChg] = useState<Record<string, number | null>>({});

  useEffect(() => {
    let dead = false;
    (async () => {
      const out: Record<string, number | null> = {};
      for (const p of pools) {
        const pool = p.isMigrated && p.dammPool ? p.dammPool : p.pool;
        try {
          const r = await fetch(`/api/candles?pool=${pool}&mint=${p.mint}&interval=1d&net=${net}`);
          const j = await r.json();
          const cs = j.candles ?? [];
          if (cs.length >= 1) {
            const o = cs[0].open;
            const c = cs[cs.length - 1].close;
            out[p.mint] = o > 0 ? ((c - o) / o) * 100 : null;
          } else out[p.mint] = null;
        } catch {
          out[p.mint] = null;
        }
      }
      if (!dead) setChg(out);
    })();
    return () => {
      dead = true;
    };
  }, [pools, net]);

  const chip = (p: TickerPool, key: string) => {
    const c = chg[p.mint];
    const up = (c ?? 0) >= 0;
    return (
      <a
        key={key}
        href={`${lang === 'en' ? '/en' : ''}/token/${p.mint}`}
        className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3 py-1 text-xs whitespace-nowrap hover:border-purple-300"
      >
        <span className="font-semibold text-black">{p.symbol || p.name}</span>
        <span className="text-black/60">
          {p.priceUsd ? fmtUsd(p.priceUsd) : p.priceSol > 0 ? `${p.priceSol.toFixed(9)} SOL` : '—'}
        </span>
        <span className={up ? 'text-emerald-600' : 'text-red-500'}>
          {c === null || c === undefined ? '—' : `${up ? '+' : ''}${c.toFixed(2)}%`}
        </span>
      </a>
    );
  };

  if (pools.length === 0) return null;

  if (pools.length <= 4) {
    return (
      <div className="inline-flex flex-wrap items-center justify-center gap-2 mb-6">
        <span className="text-xs font-semibold tracking-wide text-purple-700">
          {lang === 'en' ? 'LIVE · ' : '已发币 · '}
        </span>
        {pools.map((p) => chip(p, p.mint))}
      </div>
    );
  }

  const loop = [...pools, ...pools];
  return (
    <div className="mb-6 overflow-hidden" style={{ maxWidth: '100%' }}>
      <style>{`@keyframes flp-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}.flp-marquee{animation:flp-marquee 40s linear infinite;width:max-content}`}</style>
      <div className="flp-marquee flex items-center gap-2">
        {loop.map((p, i) => chip(p, `${p.mint}-${i}`))}
      </div>
    </div>
  );
}