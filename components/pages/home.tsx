'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { dict, pathFor, type Lang } from '@/lib/i18n';
import { VAULTS, FAIR_MINT } from '@/lib/addresses';
import { fmtUsd } from '@/lib/usd';
import { useNetwork } from '@/components/solana-provider';
import LaunchCountdown from '@/components/launch-countdown';
import LaunchTicker from '@/components/launch-ticker';
import DividendClaim from '@/components/dividend-claim';
import { ECOSYSTEM } from '@/lib/ecosystem';
import { AUDIT } from '@/lib/audit-summary';
import { REPO_CONTRACT } from '@/lib/repo';

type Pool = {
  pool: string;
  mint: string;
  isMother: boolean;
  priceSol: number;
  priceUsd: number | null;
  quoteReserve: number;
  baseReserve: number;
  isMigrated: boolean;
  progress: number;
  name: string;
  symbol: string;
  dammPool: string;
  /** 链上 mint supply（base units）与 decimals，用来展示总量/已销毁，直读 RPC */
  supply: number;
  decimals: number;
};

type Platform = {
  ok: boolean;
  fairMint: string;
  fairPool: string;
  threshold: number;
  solUsd: number | null;
  pools: Pool[];
  stats: { launched: number | null; raisedSol: number | null; poolCount: number; totalRaised: number };
  platform: {
    totalBurned: number;
    vaults: { dividend: string; ops: string; liq: string };
    vaultLamports: { dividend: number; ops: number; liq: number };
    opsOwner?: string;
    opsOwnerLamports?: number;
    totalDividends?: number;
    fairCurveBound: boolean;
  };
  fetchedAt?: number;
};

const fmtSol = (lamports: number, digits = 4) => (lamports / 1e9).toFixed(digits);
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-6)}`;
/** 链上整数（base units）转展示用量：固定两位小数 + 千分位，数值全部来自 RPC，不做本地推算。 */
const fmtUnits = (raw: number | null | undefined, decimals = 6) =>
  raw == null || !Number.isFinite(raw)
    ? '—'
    : (raw / 10 ** decimals).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 状态卡里的一行键值 */
function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] py-3 first:border-t-0">
      <span className="shrink-0 text-[12.5px] text-white/40">{k}</span>
      <span className="flex min-w-0 items-center justify-end gap-1.5 text-[12.5px] font-semibold text-white/90">
        {children}
      </span>
    </div>
  );
}

/** 代币经济环图（母币 / 子币共用） */
function Donut({
  gradient,
  center,
  centerSub,
  size = 180,
}: {
  gradient: string;
  center: string;
  centerSub: string;
  size?: number;
}) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: gradient,
          WebkitMaskImage: 'radial-gradient(circle, transparent 60%, #000 60.5%)',
          maskImage: 'radial-gradient(circle, transparent 60%, #000 60.5%)',
        }}
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
        <div className="text-[16px] font-bold leading-none tracking-[-0.02em] text-white">{center}</div>
        <div className="mt-1.5 text-[10px] uppercase tracking-[0.08em] text-white/40">{centerSub}</div>
      </div>
    </div>
  );
}

export default function HomeContent({ lang }: { lang: Lang }) {
  const t = dict[lang].home;
  const { network, guard } = useNetwork();
  const [p, setP] = useState<Platform | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    let dead = false;
    const load = () =>
      fetch(`/api/pools?net=${network.id}`)
        .then((r) => r.json())
        .then((d: Platform) => {
          if (!dead) setP(d);
        })
        .catch(() => {});
    load();
    // 有新的发射要能自己冒出来，60s 拉一次
    const timer = setInterval(load, 60_000);
    return () => {
      dead = true;
      clearInterval(timer);
    };
  }, [network.id]);

  const mother = p?.pools.find((x) => x.isMother);
  // 只有主网真的有池子才敢写 LIVE；devnet 上的测试池不算上线。
  const live = network.id === 'mainnet' && !!p && (p.pools?.length ?? 0) > 0;
  const cluster = network.id === 'mainnet' ? '' : '?cluster=devnet';
  // 合约地址只在该网络真的部署后才显示：主网还没上线时 programId 可能被 env 填成 devnet 地址，
  // 直接展示会给出一个主网上根本不存在的地址（并链到 solscan 主网的空白页）。
  const programId = guard === 'ok' ? network.programId || '' : '';
  // 母币 mint：优先实时数据，其次本网络固定值；都没有就留空显示占位。
  // devnet 有真实母币 mint，主网发行前留空，避免把计划地址当成已存在的 mint 展示。
  const fairMint = p?.fairMint || mother?.mint || network.motherMint || FAIR_MINT || '';
  // devnet 的 mint 必须带网络标注，否则和主网计划 mint 看混。
  const fairMintLabel = network.id === 'devnet' ? `${t.stFairMint}（Devnet）` : t.stFairMint;
  // 总发币量：按链上实际的池子数（stats.poolCount，含母币），与下方动态条的数量一致。
  const launched = p ? (p.stats?.poolCount ?? p.pools?.length ?? null) : null;
  const progress = Math.max(0, Math.min(100, Math.round((mother?.progress ?? 0) * 100)));

  const topPools = useMemo(
    () => [...(p?.pools ?? [])].sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0)).slice(0, 3),
    [p],
  );

  const dividendBal = p?.platform?.vaultLamports?.dividend ?? 0;
  const opsBal = p?.platform?.vaultLamports?.ops ?? 0;
  // 累计分红：与图1「Dividend claims」行、状态卡「合计分红」行共用同一个字符串，保证两处数字完全一致。
  const totalDividendsDisplay = p ? `${fmtSol(p.platform?.totalDividends ?? 0, 3)} SOL` : '—';
  // 分红进度的分母是金库起轮额 20 SOL（合约 DIVIDEND_MIN_LAMPORTS），不是曲线迁移门槛 400 SOL。
  // 旧代码拿 threshold（= 迁移门槛）当分母，进度条永远贴近 0，文案却写「分红阈值」。
  const divThresholdSol = 20;
  const divPct = Math.min(100, Math.round((dividendBal / 1e9 / divThresholdSol) * 100));
  const opsPct = dividendBal + opsBal > 0 ? Math.round((opsBal / (dividendBal + opsBal)) * 100) : 0;

  const copy = async (v: string) => {
    try {
      await navigator.clipboard.writeText(v);
      setCopied(v);
      setTimeout(() => setCopied(null), 1400);
    } catch {
      /* 剪贴板被拒就静默失败，地址本身可读 */
    }
  };

  const vaults = [
    {
      label: t.treDividend,
      tag: null as string | null,
      bal: dividendBal,
      addr: p?.platform?.vaults?.dividend || VAULTS.dividend,
      barPct: divPct,
      barLabel: `${divPct}% ${t.treThreshold}`,
    },
    {
      label: t.treOps,
      tag: null as string | null,
      bal: opsBal,
      addr: p?.platform?.vaults?.ops || VAULTS.ops,
      barPct: opsPct,
      barLabel: `${opsPct}% ${t.treShare}`,
      owner: p?.platform?.opsOwner || '',
      ownerBal: p?.platform?.opsOwnerLamports ?? 0,
    },
  ];

  const stepColors = ['#9945FF', '#00C2FF', '#14F195', '#FFB020'];
  const cardColors = ['#00C2FF', '#FF5C7A', '#14F195', '#9945FF'];

  return (
    <div className="flp-dark">
      {/* ============ 协议 Program ID：属于整个协议，放在导航栏正下方居中条 ============ */}
      <div className="relative z-10 border-b border-white/[0.08] bg-white/[0.015]">
        <div className="mx-auto flex w-full max-w-[1160px] items-center justify-center gap-2 px-6 py-2.5">
          <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/35">
            {t.stProgram}
          </span>
          {programId ? (
            <>
              <a
                href={`https://solscan.io/account/${programId}${cluster}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 truncate font-mono text-[11.5px] text-[#C9B0FF] hover:text-white sm:text-[12px]"
                title={programId}
              >
                {programId}
              </a>
              <button
                type="button"
                onClick={() => copy(programId)}
                className="shrink-0 rounded border border-white/15 px-1.5 py-0.5 text-[10px] text-white/50 hover:text-white"
              >
                {copied === programId ? '✓' : t.copy}
              </button>
            </>
          ) : (
            <span className="font-mono text-[11.5px] text-white/35">TBA</span>
          )}
        </div>
      </div>

      {/* ============ 已发币动态条 ============ */}
      <LaunchTicker pools={p?.pools ?? []} lang={lang} />

      {/* ============ HERO ============ */}
      <section className="relative overflow-hidden pb-12 pt-9 md:pb-16 md:pt-12">
        <div className="flp-grid" aria-hidden />
        <div className="flp-glow" aria-hidden />

        <div className="relative mx-auto grid w-full max-w-[1160px] items-center gap-10 px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#9945FF]/45 bg-[#9945FF]/10 px-3 py-1 text-[11px] uppercase tracking-[0.06em] text-[#D9C8FF]">
                <span className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-[#14F195]' : 'bg-[#9945FF]/70'}`} />
                {live ? t.badgeLive : t.badge}
              </span>

              {/* 总发币量：来自 /api/pools 的 stats.launched，读不到显示 — */}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-3 py-1 text-[11px] text-white/55 gap-1">
                {lang === 'en' ? (
                  <>
                    <span className="font-semibold tabular-nums text-white">{launched ?? '—'}</span>
                    {launched === 1 ? 'token launched' : 'tokens launched'}
                  </>
                ) : (
                  <>
                    已发币
                    <span className="font-semibold tabular-nums text-white">{launched ?? '—'}</span>
                    枚
                  </>
                )}
              </span>
            </div>

            <h1 className="mt-5 text-[31px] font-extrabold leading-[1.07] tracking-[-0.03em] text-white sm:text-[40px] lg:text-[56px]">
              {t.title1}
              <br />
              {t.title2}
              <br />
              <span className="flp-grad">{t.titleGrad}</span>
            </h1>

            <p className="mt-5 max-w-[520px] text-[15px] leading-[1.65] text-white/60 sm:text-[16.5px]">{t.subtitle}</p>

            <div className="mt-6 flex flex-wrap gap-2">
              {t.chips.map((c) => (
                <span
                  key={c}
                  className="inline-flex h-[30px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-[12.5px] text-white/75"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#14F195" strokeWidth="2.4">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                  {c}
                </span>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href={pathFor(lang, '/launch')}
                className="flp-btn-primary inline-flex h-[46px] items-center rounded-[11px] px-6 text-[14px] font-semibold"
              >
                {t.ctaLaunch}
              </Link>
              <Link
                href={pathFor(lang, '/whitepaper')}
                className="inline-flex h-[46px] items-center rounded-[11px] border border-white/15 bg-white/[0.04] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-white/[0.09]"
              >
                {t.ctaWhitepaper}
              </Link>
            </div>
          </div>

          {/* 实时状态卡：全部字段来自 /api/pools，读不到就显示占位，不编数 */}
          <div className="flp-card relative rounded-[18px] p-6 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="text-[11px] uppercase tracking-[0.1em] text-white/40">{t.statusLabel}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-2.5 py-1 text-[11px] text-white/60">
                <span className={`h-1.5 w-1.5 rounded-full ${p ? 'bg-[#14F195]' : 'bg-[#FFB020]'}`} />
                {p ? t.statusVerified : t.statusSyncing}
              </span>
            </div>

            <LaunchCountdown lang={lang} variant="card" />

            <div className="mt-4">
              <Row k={fairMintLabel}>
                {fairMint ? (
                  <>
                    <a
                      href={`https://solscan.io/token/${fairMint}${cluster}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-[12px] text-[#C9B0FF] hover:text-white"
                    >
                      {short(fairMint)}
                    </a>
                    <button
                      type="button"
                      onClick={() => copy(fairMint)}
                      className="rounded border border-white/15 px-1.5 py-0.5 text-[10px] text-white/50 hover:text-white"
                    >
                      {copied === fairMint ? '✓' : t.copy}
                    </button>
                  </>
                ) : (
                  <span className="text-white/40">—</span>
                )}
              </Row>

              <Row k={t.stSupply}>
                <span className="tabular-nums">{mother ? fmtUnits(mother.supply, mother.decimals ?? 6) : '—'}</span>
              </Row>

              <Row k={t.stBurned}>
                <span className="tabular-nums">{p ? fmtUnits(p.platform.totalBurned, mother?.decimals ?? 6) : '—'}</span>
              </Row>

              <Row k={t.stTotalDividends}>
                <span className="tabular-nums">{totalDividendsDisplay}</span>
              </Row>

              <Row k={t.stLp}>
                {p ? (
                  <span className={mother?.isMigrated || p.platform.fairCurveBound ? 'text-[#14F195]' : 'text-[#FFB020]'}>
                    {mother?.isMigrated || p.platform.fairCurveBound ? t.stLpLocked : t.stLpPending}
                  </span>
                ) : (
                  <span className="text-white/40">—</span>
                )}
              </Row>

              {mother && mother.priceUsd ? (
                <Row k={lang === 'en' ? 'Price' : '价格'}>
                  <span className="tabular-nums">{fmtUsd(mother.priceUsd)}</span>
                </Row>
              ) : null}
            </div>

            {mother && (
              <p className="mt-2 text-[11px] leading-5 text-white/35">
                {t.motherPool}：{short(mother.pool)} · {t.expCurve} {progress}%
                <Link href={pathFor(lang, `/token/${mother.mint}`)} className="ml-2 whitespace-nowrap text-[#C9B0FF] hover:text-white">
                  {t.details} →
                </Link>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ============ 生态条 ============ */}
      <div className="border-y border-white/10 bg-white/[0.012]">
        <div className="mx-auto flex w-full max-w-[1160px] flex-wrap items-center gap-x-8 gap-y-3 px-6 py-5">
          <span className="text-[11px] uppercase tracking-[0.1em] text-white/30">{t.trustLabel}</span>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
            {ECOSYSTEM.map((e) => (
              <a
                key={e.name}
                href={e.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-white/35 transition-colors hover:text-white/90"
              >
                <span className="h-[9px] w-[9px] rounded-[3px] bg-white/20 transition-colors group-hover:bg-[#9945FF]" />
                {e.name}
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* ============ HOW IT WORKS ============ */}
      <section className="py-16 md:py-24">
        <div className="mx-auto w-full max-w-[1160px] px-6">
          <div className="max-w-[620px]">
            <div className="text-[11.5px] uppercase tracking-[0.12em] text-[#B79BFF]">{t.howEyebrow}</div>
            <h2 className="mt-3 text-[29px] font-bold leading-[1.16] tracking-[-0.03em] text-white sm:text-[36px]">
              {t.howTitle}
            </h2>
            <p className="mt-3 text-[15px] text-white/55">{t.howSub}</p>
          </div>

          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
            {t.steps.map((s, i) => (
              <div key={s.t} className="relative lg:pr-7">
                {i < t.steps.length - 1 && (
                  <span
                    className="absolute left-[38px] right-0 top-[15px] hidden h-px lg:block"
                    style={{ background: `linear-gradient(90deg, ${stepColors[i]}66, rgba(255,255,255,0.06))` }}
                  />
                )}
                <div
                  className="mb-4 flex h-[30px] w-[30px] items-center justify-center rounded-[9px] border text-[12.5px] font-bold"
                  style={{
                    borderColor: `${stepColors[i]}66`,
                    background: `${stepColors[i]}1F`,
                    color: stepColors[i],
                  }}
                >
                  {String(i + 1).padStart(2, '0')}
                </div>
                <h3 className="text-[15.5px] font-semibold text-white">{s.t}</h3>
                <p className="mt-1.5 text-[13.5px] leading-6 text-white/50">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ TOKENOMICS ============ */}
      <section id="tokenomics" className="pb-16 md:pb-24">
        <div className="mx-auto w-full max-w-[1160px] px-6">
          <div className="max-w-[620px]">
            <div className="text-[11.5px] uppercase tracking-[0.12em] text-[#B79BFF]">{t.tokEyebrow}</div>
            <h2 className="mt-3 text-[29px] font-bold leading-[1.16] tracking-[-0.03em] text-white sm:text-[36px]">
              {t.tokTitle}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* ---------- 母币 4 / 3 / 2 / 1 ---------- */}
            <div className="flp-card flex flex-col rounded-[15px] p-6">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#B79BFF]">
                  {t.tokMotherTag}
                </span>
              </div>

              <div className="mt-6 flex flex-1 flex-col items-center gap-6 sm:flex-row sm:gap-7">
                <Donut
                  gradient="conic-gradient(#9945FF 0 40%, #00C2FF 40% 70%, #14F195 70% 90%, #E6E6EB 90% 100%)"
                  center={t.tokCenter}
                  centerSub={t.tokCenterSub}
                />

                <div className="w-full min-w-0 flex-1">
                  {t.tokLegend.map((l, i) => (
                    <div
                      key={l.t}
                      className="flex items-start gap-3 border-b border-white/[0.08] py-3 first:pt-0 last:border-b-0 last:pb-0"
                    >
                      <span
                        className="mt-[5px] h-[10px] w-[10px] shrink-0 rounded-[3px]"
                        style={{ background: ['#9945FF', '#00C2FF', '#14F195', '#E6E6EB'][i] }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="text-[13.5px] text-white/90">{l.t}</span>
                        <span className="block text-[11px] leading-[1.5] text-white/40">{l.d}</span>
                      </span>
                      <span className="text-[13.5px] font-bold tabular-nums text-white">{l.p}</span>
                    </div>
                  ))}
                </div>
              </div>

              <p className="mt-auto pt-5 text-[11.5px] leading-5 text-white/35">{t.tokNoteMother}</p>
            </div>

            {/* ---------- 子币 85 / 10 / 5 ---------- */}
            <div className="flp-card flex flex-col rounded-[15px] p-6">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#7FE9BC]">
                  {t.tokSubTag}
                </span>
              </div>

              <div className="mt-6 flex flex-1 flex-col items-center gap-6 sm:flex-row sm:gap-7">
                <Donut
                  gradient="conic-gradient(#FFB020 0 85%, #9945FF 85% 95%, #14F195 95% 100%)"
                  center={t.tokSubCenter}
                  centerSub={t.tokSubCenterSub}
                />

                <div className="w-full min-w-0 flex-1">
                  {t.tokLegendSub.map((l, i) => (
                    <div
                      key={l.t}
                      className="flex items-start gap-3 border-b border-white/[0.08] py-3 first:pt-0 last:border-b-0 last:pb-0"
                    >
                      <span
                        className="mt-[5px] h-[10px] w-[10px] shrink-0 rounded-[3px]"
                        style={{ background: ['#FFB020', '#9945FF', '#14F195'][i] }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="text-[13.5px] text-white/90">{l.t}</span>
                        <span className="block text-[11px] leading-[1.5] text-white/40">{l.d}</span>
                      </span>
                      <span className="text-[13.5px] font-bold tabular-nums text-white">{l.p}</span>
                    </div>
                  ))}
                </div>
              </div>

              <p className="mt-auto pt-5 text-[11.5px] leading-5 text-white/35">{t.tokNoteSub}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ============ CORE ADVANTAGES ============ */}
      <section id="core" className="pb-16 md:pb-24">
        <div className="mx-auto w-full max-w-[1160px] px-6">
          <div className="max-w-[620px]">
            <div className="text-[11.5px] uppercase tracking-[0.12em] text-[#B79BFF]">{t.advEyebrow}</div>
            <h2 className="mt-3 text-[29px] font-bold leading-[1.16] tracking-[-0.03em] text-white sm:text-[36px]">
              {t.advTitle}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {t.cards.map((c, i) => {
              const wide = i === 3;
              return (
                <div
                  key={c.t}
                  className={`flp-card rounded-[15px] p-6 transition-colors hover:border-white/20 ${
                    wide ? 'lg:col-span-3 lg:flex lg:items-start lg:gap-6' : 'flex flex-col'
                  }`}
                >
                  <div
                    className="mb-4 flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] border"
                    style={{
                      borderColor: `${cardColors[i]}4D`,
                      background: `${cardColors[i]}1A`,
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={cardColors[i]} strokeWidth="2">
                      {i === 0 && <path d="M3 12h4l3-8 4 16 3-8h4" />}
                      {i === 1 && <path d="M12 3v18M5 10l7-7 7 7" />}
                      {i === 2 && <path d="M12 3l9 5-9 5-9-5 9-5zm9 9l-9 5-9-5" />}
                      {i === 3 && <path d="M4 10h16v10H4zM8 10V7a4 4 0 018 0v3" />}
                    </svg>
                  </div>
                  <div className={wide ? 'flex-1' : ''}>
                    <h3 className="text-[16.5px] font-semibold tracking-[-0.01em] text-white">{c.t}</h3>
                    <p className="mt-2 text-[14px] leading-[1.62] text-white/55">{c.d}</p>
                    {wide && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {[
                          lang === 'en' ? 'No unlock instruction' : '无解锁指令',
                          lang === 'en' ? 'No migrate instruction' : '无迁移指令',
                          lang === 'en' ? 'Locked NFT owned by Token-2022' : '锁定 NFT 归 Token-2022 持有',
                        ].map((chip) => (
                          <span
                            key={chip}
                            className="rounded-md border border-white/10 bg-white/[0.02] px-2.5 py-1 text-[11px] text-white/50"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    )}
                    {!wide && (
                      <Link
                        href={pathFor(lang, '/whitepaper')}
                        className="mt-4 inline-block text-[12.5px] text-[#B79BFF] hover:text-white"
                      >
                        {c.m} →
                      </Link>
                    )}
                  </div>
                  {wide && (
                    <Link
                      href={pathFor(lang, '/audit')}
                      className="mt-4 inline-block shrink-0 text-[12.5px] text-[#B79BFF] hover:text-white lg:mt-0"
                    >
                      {c.m} →
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============ SECURITY ============ */}
      <section className="pb-16 md:pb-24">
        <div className="mx-auto w-full max-w-[1160px] px-6">
          <div className="max-w-[640px]">
            <div className="text-[11.5px] uppercase tracking-[0.12em] text-[#B79BFF]">{t.secEyebrow}</div>
            <h2 className="mt-3 text-[29px] font-bold leading-[1.16] tracking-[-0.03em] text-white sm:text-[36px]">
              {t.secTitle1}
              <br />
              {t.secTitle2}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="flp-card min-w-0 rounded-[15px] p-6">
              <div className="mb-5 grid grid-cols-3 gap-3">
                {t.secKpi.map((k) => (
                  <div key={k.l} className="rounded-[12px] border border-white/10 bg-white/[0.02] px-4 py-3.5">
                    <div className="text-[22px] font-bold leading-none tracking-[-0.03em] text-[#14F195] tabular-nums">
                      {k.v}
                    </div>
                    <div className="mt-2 text-[10.5px] uppercase tracking-[0.06em] text-white/35">{k.l}</div>
                  </div>
                ))}
              </div>

              <div className="text-[10.5px] uppercase tracking-[0.1em] text-white/35">{t.secHashLabel}</div>
              <div className="mt-2 truncate rounded-lg border border-white/10 bg-black/40 px-3 py-2.5 font-mono text-[11.5px] text-white/70">
                {AUDIT.programHash}
              </div>

              <div className="mt-4 flex gap-2.5 rounded-[10px] border border-[#FFB020]/30 bg-[#FFB020]/[0.07] px-4 py-3">
                <span className="text-[13px] font-bold text-[#FFB020]">!</span>
                <span className="text-[12.5px] leading-6 text-[#F4D9A8]">{t.secNoAudit}</span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={pathFor(lang, '/audit')}
                  className="inline-flex h-[34px] items-center rounded-lg border border-white/15 bg-white/[0.04] px-3.5 text-[12.5px] font-semibold text-white hover:bg-white/[0.09]"
                >
                  {t.secReview}
                </Link>
                <a
                  href={REPO_CONTRACT}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-[34px] items-center rounded-lg border border-white/15 bg-white/[0.04] px-3.5 text-[12.5px] font-semibold text-white hover:bg-white/[0.09]"
                >
                  {t.secSource} ↗
                </a>
              </div>
            </div>

            <div className="flp-card min-w-0 rounded-[15px] p-6">
              <div className="text-[10.5px] uppercase tracking-[0.1em] text-white/35">{t.secBoundary}</div>
              <p className="mt-3 text-[14px] leading-[1.7] text-white/55">{t.secBoundaryLead}</p>
              <div className="mt-3">
                {t.secBoundaryItems.map((item, i) => (
                  <div key={item} className="flex items-center gap-3 border-b border-white/[0.08] py-3.5 last:border-b-0">
                    <span
                      className="mt-[5px] h-[10px] w-[10px] shrink-0 rounded-[3px]"
                      style={{ background: ['#14F195', '#00C2FF', '#FFB020'][i] }}
                    />
                    <span className="flex-1 text-[13.5px] text-white/85">{item}</span>
                    <span className="font-mono text-[11.5px] text-white/35">{t.secBoundaryWho[i]}</span>
                  </div>
                ))}
              </div>
              <a
                href={AUDIT.anchor}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 block truncate rounded-lg border border-white/10 bg-black/40 px-3 py-2.5 font-mono text-[11px] text-white/45 hover:text-white/70"
              >
                arweave.net/{AUDIT.anchor.split('/').pop()?.slice(0, 18)}… · out-of-band anchor
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ============ TREASURY ============ */}
      <section id="vaults" className="pb-16 md:pb-24">
        <div className="mx-auto w-full max-w-[1160px] px-6">
          <div className="max-w-[620px]">
            <div className="text-[11.5px] uppercase tracking-[0.12em] text-[#B79BFF]">{t.treEyebrow}</div>
            <h2 className="mt-3 text-[29px] font-bold leading-[1.16] tracking-[-0.03em] text-white sm:text-[36px]">
              {t.treTitle}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {vaults.map((v, i) => (
              <div key={v.label} className="flp-card min-w-0 rounded-[15px] p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <span className="text-[10.5px] uppercase tracking-[0.1em] text-white/40">{v.label}</span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] ${
                      v.tag ? 'border-[#00C2FF]/30 text-[#8FE0FF]' : 'border-[#14F195]/30 text-[#8FF0C6]'
                    }`}
                  >
                    <span className={`h-1 w-1 rounded-full ${v.tag ? 'bg-[#00C2FF]' : 'bg-[#14F195]'}`} />
                    {v.tag ?? (lang === 'en' ? 'live' : '实时')}
                  </span>
                </div>

                <div className="text-[26px] font-bold leading-none tracking-[-0.03em] text-white tabular-nums">
                  {p ? fmtSol(v.bal, 3) : '—'}
                  <span className="ml-1.5 text-[13px] font-medium text-white/40">SOL</span>
                </div>

                <div className="mt-4 h-[5px] overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${v.barPct}%`,
                      background:
                        i === 0 ? 'linear-gradient(90deg,#9945FF,#14F195)' : 'linear-gradient(90deg,#00C2FF,#14F195)',
                    }}
                  />
                </div>
                <div className="mt-2 text-[11.5px] text-white/35">{v.barLabel}</div>

                <div className="mt-4 flex items-center gap-2 border-t border-white/[0.08] pt-3.5">
                  <span className="truncate font-mono text-[11.5px] text-white/45" title={v.addr || t.treTba}>
                    {v.addr || t.treTba}
                  </span>
                  {v.addr && (
                    <button
                      type="button"
                      onClick={() => copy(v.addr)}
                      className="ml-auto shrink-0 rounded border border-white/15 px-1.5 py-0.5 text-[10px] text-white/45 hover:text-white"
                    >
                      {copied === v.addr ? '✓' : t.treCopy}
                    </button>
                  )}
                  {v.addr && (
                    <a
                      href={`https://solscan.io/account/${v.addr}${cluster}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-[11.5px] text-[#8FE9C6] hover:text-white"
                    >
                      {t.treView} ↗
                    </a>
                  )}
                </div>

                {v.owner ? (
                  <div className="mt-2.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[10px] uppercase tracking-[0.08em] text-white/35">
                        {t.treOpsWallet}
                      </span>
                      <span className="shrink-0 text-[11.5px] tabular-nums text-white/60">
                        {fmtSol(v.ownerBal, 3)} SOL
                      </span>
                    </div>
                    <a
                      href={`https://solscan.io/account/${v.owner}${cluster}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 block break-all font-mono text-[11px] text-white/55 hover:text-white"
                      title={v.owner}
                    >
                      {v.owner}
                    </a>
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          <div className="flp-card mt-4 rounded-[15px] px-6 py-5">
            <DividendClaim lang={lang} dark totalDividends={totalDividendsDisplay} />
            <p className="mt-3 border-t border-white/[0.08] pt-3 text-[11.5px] text-white/30">{t.treHidden}</p>
          </div>
        </div>
      </section>

      {/* ============ EXPLORE PREVIEW ============ */}
      <section className="pb-16 md:pb-24">
        <div className="mx-auto w-full max-w-[1160px] px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-[11.5px] uppercase tracking-[0.12em] text-[#B79BFF]">{t.expEyebrow}</div>
              <h2 className="mt-3 text-[26px] font-bold tracking-[-0.03em] text-white sm:text-[32px]">{t.expTitle}</h2>
            </div>
            <Link href={pathFor(lang, '/explore')} className="text-[13px] text-white/55 hover:text-white">
              {t.expAll} →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {topPools.map((pool) => (
              <Link
                key={pool.pool}
                href={pathFor(lang, `/token/${pool.mint}`)}
                className="flp-card group min-w-0 rounded-[15px] p-5 transition-colors hover:border-white/20"
              >
                <div className="mb-4 flex items-center gap-2.5">
                  <span
                    className="h-[30px] w-[30px] shrink-0 rounded-full"
                    style={{ background: 'conic-gradient(from 200deg,#9945FF,#14F195)' }}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold text-white">
                      {pool.symbol || pool.name || '—'}
                    </span>
                    <span className="block truncate text-[11px] text-white/35">
                      {pool.isMother ? (lang === 'en' ? 'Genesis · mother' : '创世 · 母币') : lang === 'en' ? 'Sub-token' : '子币'}
                    </span>
                  </span>
                  {pool.isMigrated && (
                    <span className="ml-auto shrink-0 rounded border border-[#14F195]/30 px-1.5 py-0.5 text-[10px] text-[#8FF0C6]">
                      {t.expMigrated}
                    </span>
                  )}
                </div>
                <div className="h-[6px] overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#9945FF] to-[#14F195]"
                    style={{ width: `${Math.max(2, Math.min(100, Math.round((pool.progress ?? 0) * 100)))}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11.5px] text-white/35">
                  <span>
                    {t.expCurve} <b className="font-semibold text-white/70">{Math.round((pool.progress ?? 0) * 100)}%</b>
                  </span>
                  <span className="tabular-nums">
                    <b className="font-semibold text-white/70">{fmtSol(pool.quoteReserve, 1)}</b> SOL
                  </span>
                </div>
              </Link>
            ))}

            {topPools.length === 0 && (
              <div className="flex min-h-[150px] items-center justify-center rounded-[15px] border border-dashed border-white/15 p-6 text-center text-[13px] text-white/35 sm:col-span-2 lg:col-span-3">
                {p ? t.expEmpty : '…'}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============ FAQ ============ */}
      <section className="pb-16 md:pb-24">
        <div className="mx-auto w-full max-w-[1160px] px-6">
          <div className="max-w-[620px]">
            <div className="text-[11.5px] uppercase tracking-[0.12em] text-[#B79BFF]">{t.faqEyebrow}</div>
            <h2 className="mt-3 text-[29px] font-bold tracking-[-0.03em] text-white sm:text-[36px]">{t.faqTitle}</h2>
          </div>

          <div className="mt-8 grid gap-x-12 md:grid-cols-2">
            {t.faqs.map((f) => (
              <div key={f.q} className="flex gap-3.5 border-b border-white/[0.08] py-5">
                <span className="text-[15px] leading-6 text-[#B79BFF]">+</span>
                <div>
                  <div className="text-[14.5px] font-semibold text-white/90">{f.q}</div>
                  <p className="mt-1.5 text-[13.5px] leading-6 text-white/45">{f.a}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[12px] text-white/30">{t.risk}</p>
        </div>
      </section>

      {/* ============ CTA ============ */}
      <section className="pb-12 md:pb-14">
        <div className="mx-auto w-full max-w-[1160px] px-6">
          <div
            className="relative overflow-hidden rounded-[22px] border border-[#9945FF]/35 px-7 py-10 md:px-14 md:py-14"
            style={{
              background:
                'radial-gradient(120% 160% at 0% 0%, rgba(153,69,255,.28), transparent 55%), radial-gradient(100% 140% at 100% 100%, rgba(20,241,149,.16), transparent 55%), #0C0C14',
            }}
          >
            <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
              <div>
                <h2 className="text-[27px] font-bold leading-[1.15] tracking-[-0.03em] text-white sm:text-[34px]">
                  {t.ctaTitle1}
                  <br />
                  {t.ctaTitle2}
                </h2>
                <p className="mt-3 max-w-[440px] text-[14.5px] leading-6 text-white/55">{t.ctaSub}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href={pathFor(lang, '/launch')}
                  className="flp-btn-primary inline-flex h-[46px] items-center rounded-[11px] px-6 text-[14px] font-semibold"
                >
                  {t.ctaLaunch}
                </Link>
                <Link
                  href={pathFor(lang, '/whitepaper')}
                  className="inline-flex h-[46px] items-center rounded-[11px] border border-white/15 bg-white/[0.04] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-white/[0.09]"
                >
                  {t.ctaWhitepaper}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
