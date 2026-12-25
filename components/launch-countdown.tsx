'use client';

import { useEffect, useState } from 'react';
import type { Lang } from '@/lib/i18n';

export const LAUNCH_UTC = Date.parse('2026-12-25T14:21:07Z');

const COPY = {
  zh: {
    label: 'FAIR 状态',
    units: ['天', '时', '分', '秒'],
    done: 'FAIR 已上线',
    hint: '母币已于 2026-12-25 在 Solana 主网发行，曲线在 DBC 上公开交易；子币发行为分阶段开放。链上数据与官方公告为准。',
  },
  en: {
    label: 'FAIR status',
    units: ['days', 'hrs', 'min', 'sec'],
    done: 'FAIR is live',
    hint: 'The FAIR mother token launched on Solana mainnet on 2026-12-25 and the bonding curve trades publicly on DBC; child-token issuance opens in stages. On-chain data and official channels are authoritative.',
  },
} as const;

function parts(ms: number) {
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1_000);
  return [d, h, m, s] as const;
}

const pad = (i: number, v: number) => (i === 0 ? String(v) : String(v).padStart(2, '0'));

export default function LaunchCountdown({
  lang,
  variant = 'default',
}: {
  lang: Lang;
  variant?: 'default' | 'card';
}) {
  const t = COPY[lang] ?? COPY.zh;
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const diff = LAUNCH_UTC - Date.now();
      setLeft(diff > 0 ? diff : 0);
      if (diff > 0) timer = setTimeout(tick, 1000);
    };
    tick();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  const done = left !== null && left <= 0;
  const values = left === null ? null : parts(left);

  if (variant === 'card') {
    if (done) {
      return <div className="py-3 text-lg font-semibold text-[#14F195]">{t.done}</div>;
    }
    return (
      <div className="flex gap-2">
        {(values ?? ([null, null, null, null] as unknown as readonly number[])).map((v, i) => (
          <div
            key={t.units[i]}
            className="flex-1 rounded-[11px] border border-white/10 bg-white/[0.025] px-1 pb-[9px] pt-[11px] text-center"
          >
            <div className="text-[27px] font-bold leading-none tracking-[-0.03em] tabular-nums text-white">
              {v === null ? '--' : pad(i, v)}
            </div>
            <div className="mt-[7px] text-[10px] uppercase tracking-[0.12em] text-white/40">{t.units[i]}</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="mt-10 flex flex-col items-center">
      <div className="text-xs font-semibold uppercase tracking-[0.2em] text-purple-700">{t.label}</div>
      {done ? (
        <div className="mt-3 text-2xl font-bold text-purple-700">{t.done}</div>
      ) : (
        <div className="mt-3 flex items-end gap-3 font-mono">
          {values === null ? (
            <div className="text-4xl font-bold tabular-nums text-black/20">--</div>
          ) : (
            values.map((v, i) => (
              <div key={t.units[i]} className="text-center">
                <div className="text-4xl font-bold tabular-nums text-black md:text-5xl">{pad(i, v)}</div>
                <div className="mt-1 text-[11px] text-black/40">{t.units[i]}</div>
              </div>
            ))
          )}
        </div>
      )}
      <p className="mt-4 max-w-xl text-xs leading-6 text-black/40">{t.hint}</p>
    </div>
  );
}
