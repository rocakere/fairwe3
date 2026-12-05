'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { dict, pathFor, type Lang } from '@/lib/i18n';
import { useNetwork } from '@/components/solana-provider';
import TradePanel from '@/components/trade-panel';

const TABS = ['最新发射', '即将毕业', '已迁移', '我的持仓'];
const TABS_EN = ['Newest', 'Graduating', 'Migrated', 'My Holdings'];

/** 广场卡片：每页 24 个（桌面 4 列 × 6 行，手机 2 列 × 12 行）。 */
const PAGE_SIZE = 24;

type Pool = {
  pool: string;
  mint: string;
  creator: string;
  name: string;
  symbol: string;
  image: string;
  uri: string;
  quoteReserve: number;
  baseReserve: number;
  threshold: number;
  progress: number;
  isMigrated: boolean;
  activationPoint: number;
  isMother: boolean;
  priceSol: number;
  priceUsd: number | null;
  dammPool: string;
  supply?: number;
  decimals?: number;
};

type Payload = {
  net: string;
  ok: boolean;
  reason?: string;
  fairMint: string;
  fairPool: string;
  dbcConfig: string;
  threshold: number;
  pools: Pool[];
  solUsd: number | null;
  stats: { launched: number | null; raisedSol: number | null; poolCount: number; totalRaised: number };
  fetchedAt: number;
};

const sol = (lamports: number, digits = 2) => (lamports / 1e9).toFixed(digits);

/** 市值缩写：$22.1K / $838 / $2.3M。 */
function fmtCompact(v: number | null | undefined): string {
  if (v == null || !isFinite(v) || v <= 0) return '—';
  if (v >= 1e9) return `$${(v / 1e9).toFixed(v >= 1e10 ? 0 : 1)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(v >= 1e4 ? 0 : 1)}K`;
  return `$${v.toFixed(v < 10 ? 2 : 0)}`;
}

/** activationPoint 既可能是 slot 也可能是 unix 秒；统一换成一个"距今多久"。 */
function timeAgo(ap: number, nowSlot: number | null, en: boolean): string {
  if (!ap) return '—';
  let createdSec: number | null = null;
  if (ap > 1.5e9) createdSec = ap; // 已经是 unix 秒
  else if (nowSlot != null) createdSec = Math.floor(Date.now() / 1000 - (nowSlot - ap) * 0.4); // slot → 秒（0.4s/slot）
  if (createdSec == null) return '—';
  const d = Math.max(0, Math.floor(Date.now() / 1000) - createdSec);
  if (d < 60) return en ? 'just now' : '刚刚';
  if (d < 3600) return en ? `${Math.floor(d / 60)}m ago` : `${Math.floor(d / 60)} 分钟前`;
  if (d < 86400) return en ? `${Math.floor(d / 3600)}h ago` : `${Math.floor(d / 3600)} 小时前`;
  return en ? `${Math.floor(d / 86400)}d ago` : `${Math.floor(d / 86400)} 天前`;
}

const TOKEN_2022 = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');

export default function ExplorePage({ lang }: { lang: Lang }) {
  const t = dict[lang].note.explore;
  const en = lang === 'en';
  const { network } = useNetwork();
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [active, setActive] = useState(0);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [held, setHeld] = useState<Set<string>>(new Set());
  const [trade, setTrade] = useState<Pool | null>(null);
  const [toast, setToast] = useState('');
  const [nowSlot, setNowSlot] = useState<number | null>(null);
  const [copied, setCopied] = useState('');
  const tabs = en ? TABS_EN : TABS;
  // 主网只在外部平台交易：本站不给买卖入口
  const canTrade = network.id !== 'mainnet';

  const load = useCallback(() => {
    setLoading(true);
    fetch(`/api/pools?net=${network.id}`)
      .then((r) => r.json())
      .then((d: Payload) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [network.id]);

  useEffect(() => {
    queueMicrotask(load);
    const id = setInterval(load, 45_000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    let alive = true;
    connection.getSlot().then((s) => { if (alive) setNowSlot(s); }).catch(() => {});
    return () => { alive = false; };
  }, [connection, data?.fetchedAt]);

  // 我的持仓：直接扫钱包的 Token-2022 账户，拿 mint 集合去和池子列表做交集
  useEffect(() => {
    if (!publicKey) { queueMicrotask(() => setHeld(new Set())); return; }
    connection
      .getParsedTokenAccountsByOwner(publicKey, { programId: TOKEN_2022 })
      .then((res) => {
        const mints = new Set<string>();
        for (const a of res.value) {
          const info = a.account.data.parsed?.info;
          const amount = Number(info?.tokenAmount?.uiAmount ?? 0);
          if (amount > 0) mints.add(String(info?.mint));
        }
        setHeld(mints);
      })
      .catch(() => setHeld(new Set()));
  }, [publicKey, connection]);

  const pools = useMemo(() => data?.pools ?? [], [data]);

  const shown = useMemo(() => {
    if (active === 1) return pools.filter((p) => !p.isMigrated && p.progress > 0);
    if (active === 2) return pools.filter((p) => p.isMigrated);
    if (active === 3) return pools.filter((p) => held.has(p.mint));
    return pools;
  }, [active, pools, held]);

  // 切 tab / 换网络后回到第一页，避免停在越界页
  useEffect(() => { queueMicrotask(() => setPage(1)); }, [active, network.id]);

  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const slice = useMemo(() => shown.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE), [shown, cur]);

  const copyMint = (mint: string) => {
    navigator.clipboard?.writeText(mint);
    setCopied(mint);
    setTimeout(() => setCopied(''), 1500);
  };

  const labels = en
    ? { mc: 'MC', liq: 'Liquidity', migrated: 'Migrated', live: 'Live', mother: 'Mother', none: 'Nothing here yet.', copy: 'Copy', copied: 'Copied', page: 'Page', buy: 'Buy / Sell', tokens: 'launched' }
    : { mc: '市值', liq: '流动性', migrated: '已迁移', live: '曲线中', mother: '母币', none: '这里还空着。', copy: '复制', copied: '已复制', page: '页', buy: '买入 / 卖出', tokens: '个发射' };

  const marketCap = (p: Pool) => {
    if (p.priceUsd == null || !p.supply) return null;
    return (p.supply / 10 ** (p.decimals ?? 6)) * p.priceUsd;
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-2xl font-bold text-black sm:text-3xl">{t.title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-7 text-black/60">{t.desc}</p>

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-black/50">
        <span>
          {en ? 'Network' : '网络'}：<b className="text-black/70">{network.label}</b>
        </span>
        {data?.stats.poolCount != null && (
          <span>
            {data.stats.poolCount} {labels.tokens}
          </span>
        )}
        {data?.threshold ? (
          <span>
            {en ? 'Graduation cap' : '毕业阈值'}：<b className="text-black/70">{sol(data.threshold, 2)} SOL</b>
          </span>
        ) : null}
        {data && !data.ok && data.reason ? <span className="text-amber-600">{data.reason}</span> : null}
      </div>

      <div className="mt-5 flex flex-wrap gap-2 border-b border-black/10 pb-3">
        {tabs.map((tab, i) => (
          <button
            key={tab}
            onClick={() => setActive(i)}
            className={`rounded-full px-4 py-1.5 text-sm transition ${
              active === i ? 'bg-purple-700 text-white' : 'border border-black/15 text-black/60 hover:bg-white'
            }`}
          >
            {tab}
            {i === 3 && active === 3 && held.size > 0 ? ` (${held.size})` : ''}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="mt-8 text-sm text-black/50">{en ? 'Reading chain…' : '正在读取链上数据…'}</div>
      ) : shown.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-black/15 bg-white/50 p-10 text-center text-sm text-black/50">
          {active === 3 && !publicKey ? (en ? 'Connect a wallet to see your holdings.' : '连上钱包才能看到持仓。') : labels.none}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {slice.map((p) => {
            const pct = Math.round(p.progress * 100);
            return (
              <article
                key={p.pool}
                className="group overflow-hidden rounded-2xl border border-black/10 bg-white/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <Link href={pathFor(lang, `/token/${p.mint}`)} className="block">
                  <div className="relative aspect-square w-full overflow-hidden bg-gradient-to-br from-purple-100 to-slate-100">
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.image}
                        alt={p.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-purple-400/80">
                        {p.symbol.slice(0, 4)}
                      </div>
                    )}
                    <div className="absolute left-2 top-2 flex gap-1">
                      {p.isMother && (
                        <span className="rounded-md bg-amber-400/95 px-1.5 py-0.5 text-[10px] font-bold text-black/80">{labels.mother}</span>
                      )}
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          p.isMigrated ? 'bg-emerald-500/95 text-white' : 'bg-black/55 text-white/90'
                        }`}
                      >
                        {p.isMigrated ? labels.migrated : labels.live}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 sm:p-4">
                    <div className="truncate text-sm font-bold text-black">{p.symbol}</div>
                    <div className="truncate text-[11px] text-black/45">{p.name}</div>

                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-lg font-bold tracking-tight text-black">{fmtCompact(marketCap(p))}</span>
                      <span className="text-[10px] text-black/40">{labels.mc}</span>
                    </div>
                    <div className="text-[11px] text-black/50">
                      {sol(p.quoteReserve, 2)} SOL
                    </div>

                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/10">
                        <div
                          className={`h-full rounded-full ${p.isMigrated ? 'bg-emerald-500' : 'bg-purple-600'}`}
                          style={{ width: `${Math.max(2, Math.min(100, pct))}%` }}
                        />
                      </div>
                      <span className="w-9 text-right text-xs font-bold text-black/70">{pct}%</span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px] text-black/40">
                      <button
                        type="button"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); copyMint(p.mint); }}
                        title={p.mint}
                        className="truncate font-mono hover:text-purple-700 hover:underline"
                      >
                        {copied === p.mint ? labels.copied : `${p.mint.slice(0, 4)}…${p.mint.slice(-4)}`}
                      </button>
                      <span className="flex-none">{timeAgo(p.activationPoint, nowSlot, en)}</span>
                    </div>
                  </div>
                </Link>

                {canTrade && (
                  <div className="px-3 pb-3 sm:px-4 sm:pb-4">
                    <button
                      onClick={() => setTrade(p)}
                      className={`w-full rounded-lg py-1.5 text-[11px] font-semibold text-white transition ${
                        p.isMigrated ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-purple-700 hover:bg-purple-800'
                      }`}
                    >
                      {labels.buy}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {pages > 1 && (
        <div className="mt-7 flex items-center justify-center gap-3 text-sm">
          <button
            onClick={() => setPage(Math.max(1, cur - 1))}
            disabled={cur <= 1}
            className="rounded-lg border border-black/15 px-3 py-1.5 text-xs font-semibold text-black/60 disabled:opacity-35 hover:bg-white"
          >
            ‹
          </button>
          <span className="text-xs text-black/50">
            {cur} / {pages}
          </span>
          <button
            onClick={() => setPage(Math.min(pages, cur + 1))}
            disabled={cur >= pages}
            className="rounded-lg border border-black/15 px-3 py-1.5 text-xs font-semibold text-black/60 disabled:opacity-35 hover:bg-white"
          >
            ›
          </button>
        </div>
      )}

      <div className="mt-8 flex items-center justify-between text-xs text-black/45">
        <span>{data ? `${en ? 'Updated' : '更新于'} ${new Date(data.fetchedAt).toLocaleTimeString('en-GB', { timeZone: 'UTC', hour12: false })} UTC` : ''}</span>
        <Link href={pathFor(lang, '/launch')} className="font-semibold text-purple-700 underline">
          {en ? 'Launch a token →' : '去发一个 →'}
        </Link>
      </div>

      {toast && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-700">{toast}</div>
      )}

      {trade && data && (
        <TradePanel
          pool={trade.pool}
          mint={trade.mint}
          dbcConfig={data.dbcConfig}
          kind={trade.isMigrated && trade.dammPool ? 'damm' : 'curve'}
          dammPool={trade.dammPool}
          solUsd={data.solUsd ?? null}
          priceUsd={trade.priceUsd ?? null}
          name={trade.name}
          symbol={trade.symbol}
          lang={lang === 'en' ? 'en' : 'zh'}
          onClose={() => setTrade(null)}
          onDone={(sig) => {
            setTrade(null);
            setToast(en ? `Swap confirmed: ${sig.slice(0, 10)}…` : `交易已确认：${sig.slice(0, 10)}…`);
            setTimeout(() => setToast(''), 8000);
            load();
          }}
        />
      )}
    </main>
  );
}
