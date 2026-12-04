'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fmtUsd } from '@/lib/usd';
import { pathFor, type Lang } from '@/lib/i18n';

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

/** 一次最多给几个池子算涨跌幅：每个都要扫一次链上成交，池子多时全算会把首页拖慢。 */
const MAX_CHG = 16;
/** 并发上限：服务端 /api/candles 一次要扫链，别一口气全打过去。 */
const CONCURRENCY = 4;

/**
 * 首页顶部"已发币"动态条：符号 · 现价 · 24h 涨跌幅（绿涨红跌）。
 * 涨跌幅由 /api/candles 的 1h 线取最近 24h 窗口的首开 vs 末收现算，拿不到就显示 —，不编数。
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
    const list = pools.slice(0, MAX_CHG);
    const since = Math.floor(Date.now() / 1000) - 86400;

    const one = async (p: TickerPool) => {
      const pool = p.isMigrated && p.dammPool ? p.dammPool : p.pool;
      let v: number | null = null;
      try {
        const r = await fetch(`/api/candles?pool=${pool}&mint=${p.mint}&interval=1h&net=${net}`);
        const j = await r.json();
        const cs = (j.candles ?? []).filter((k: { time: number }) => k.time >= since);
        if (cs.length >= 2) {
          const o = cs[0].open;
          const c = cs[cs.length - 1].close;
          v = o > 0 ? ((c - o) / o) * 100 : null;
        }
      } catch {
        v = null;
      }
      // 逐个回填，先算出来的先亮，不用等全部算完
      if (!dead) setChg((prev) => ({ ...prev, [p.pool]: v }));
    };

    (async () => {
      for (let i = 0; i < list.length; i += CONCURRENCY) {
        await Promise.all(list.slice(i, i + CONCURRENCY).map(one));
      }
    })();

    return () => {
      dead = true;
    };
  }, [pools, net]);

  const label = lang === 'en' ? 'LAUNCHED' : '已发币';

  const chip = (p: TickerPool) => {
    const c = chg[p.pool];
    const up = (c ?? 0) >= 0;
    const sym = p.symbol && p.symbol !== '—' ? p.symbol : p.name && p.name !== '—' ? p.name : p.mint.slice(0, 4);
    return (
      <Link
        key={p.pool}
        href={pathFor(lang, `/token/${p.mint}`)}
        className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[12px] whitespace-nowrap transition-colors hover:border-[#9945FF]/50 hover:bg-white/[0.06]"
      >
        <span className="font-semibold text-white">{sym}</span>
        <span className="tabular-nums text-white/55">
          {p.priceUsd
            ? fmtUsd(p.priceUsd)
            : p.priceSol > 0
              ? `${p.priceSol < 1e-6 ? p.priceSol.toPrecision(4) : p.priceSol.toFixed(9)} SOL`
              : lang === 'en'
                ? 'no trades'
                : '未开盘'}
        </span>
        <span
          className={`font-semibold tabular-nums ${c == null ? 'text-white/30' : up ? 'text-[#14F195]' : 'text-[#FF5C7A]'}`}
        >
          {c == null ? '—' : `${up ? '+' : ''}${c.toFixed(2)}%`}
        </span>
      </Link>
    );
  };

  return (
    <div className="flp-ticker relative z-10 border-b border-white/[0.08] bg-white/[0.015]">
      <div className="mx-auto flex w-full max-w-[1160px] items-center gap-3 px-6 py-2.5">
        <span className="flex shrink-0 items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#B79BFF]">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#14F195]" />
          {label}
        </span>

        {pools.length === 0 ? (
          <span className="text-[12px] text-white/35">
            {lang === 'en' ? 'No token launched yet' : '暂无可展示的代币'}
          </span>
        ) : (
          <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent_0,#000_3%,#000_92%,transparent_100%)]">
            {/* 两份同样内容，靠 -50% 位移无缝接回去；悬停暂停 */}
            <div className="flp-ticker-track flex w-max items-center">
              <div className="flex shrink-0 items-center gap-2 pr-2">{pools.map(chip)}</div>
              <div className="flex shrink-0 items-center gap-2 pr-2" aria-hidden>
                {pools.map(chip)}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
