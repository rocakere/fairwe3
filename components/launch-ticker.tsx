'use client';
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

/**
 * 首页顶部"已发币"动态条：符号 · 现价。
 * 价格全部来自 /api/pools 的现成字段，不再为涨跌幅单独扫链——
 * 原来那条 /api/candles 每个池要拉 100 笔交易，只为算出一个百分比，已下线。
 */
export default function LaunchTicker({
  pools,
  lang,
}: {
  pools: TickerPool[];
  lang: Lang;
}) {
  const label = lang === 'en' ? 'LAUNCHED' : '已发币';

  const chip = (p: TickerPool) => {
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
