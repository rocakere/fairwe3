'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { dict, langFromPath, pathFor, type Lang } from '@/lib/i18n';
import { useNetwork } from '@/components/solana-provider';
import { NETWORK_ORDER, NETWORKS, type NetworkId } from '@/lib/networks';

export default function Navbar() {
  // 钱包按钮依赖浏览器环境，挂载后再渲染，避免服务端/客户端不一致。
  // rAF 回调里置位：不在 effect 体内同步 setState（防级联渲染 lint）。
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const pathname = usePathname() || '/';
  const router = useRouter();
  const lang = langFromPath(pathname);
  const t = dict[lang].nav;
  const { network, setNetwork } = useNetwork();

  // 首页是深色版，导航跟着走；其余页面保持原来的浅色，互不影响。
  // 全站深色：内页已通过 app/theme-dark.css 统一深色化，导航常驻深色。
  // 显式标注 boolean，保留浅色分支以便日后加深色/浅色切换。
  const dark: boolean = true;

  const switchLang = (next: string) => {
    const nextLang = next as Lang;
    if (nextLang === lang) return;
    // English lives at the root; Chinese under /zh. No cookie: root is always English.
    const base = pathname.replace(/^\/zh/, '') || '/';
    router.push(nextLang === 'zh' ? (base === '/' ? '/zh' : `/zh${base}`) : base);
  };

  const links = [
    { href: pathFor(lang), label: t.home, match: pathFor(lang) },
    { href: `${pathFor(lang)}#core`, label: t.core, match: '#core' },
    { href: pathFor(lang, '/whitepaper'), label: t.whitepaper, match: pathFor(lang, '/whitepaper') },
    { href: pathFor(lang, '/audit'), label: t.audit, match: pathFor(lang, '/audit') },
    { href: pathFor(lang, '/explore'), label: t.explore, match: pathFor(lang, '/explore') },
    { href: pathFor(lang, '/help'), label: t.help, match: pathFor(lang, '/help') },
  ];

  const linkCls = dark
    ? 'text-[13.5px] text-white/60 transition-colors hover:text-white'
    : 'relative text-[13.5px] text-purple-700 transition-colors hover:text-purple-900 after:absolute after:left-0 after:-bottom-0.5 after:h-px after:w-0 after:bg-purple-700 after:transition-all after:duration-200 hover:after:w-full';
  const activeCls = dark ? 'text-white' : 'text-purple-900 after:w-full';

  const selectCls = dark
    ? 'cursor-pointer appearance-none bg-transparent text-[12px] text-white/70 outline-none'
    : 'cursor-pointer border border-black/20 bg-white px-1 py-1 text-[11px] text-black/70 sm:px-2 sm:text-sm';
  const pillWrap = dark
    ? 'inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1.5'
    : 'inline-flex items-center';

  return (
    <header
      className={
        dark
          ? 'nav-dark sticky top-0 z-50 w-full border-b border-white/10 bg-[#08080C]/80 backdrop-blur-xl'
          : 'sticky top-0 z-50 w-full border-b border-black/10 bg-white/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-md'
      }
    >
      <div className="mx-auto flex h-[60px] w-full max-w-[1240px] items-center gap-3 px-4 sm:px-6 lg:gap-8">
        {/* Logo */}
        <Link href={pathFor(lang)} className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span className={`text-lg font-bold sm:text-xl ${dark ? 'text-white' : 'text-purple-700'}`}>FAIR</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.png" alt="FAIR Logo" width={36} height={36} className="h-8 w-auto object-contain sm:h-9" />
        </Link>

        {/* 桌面端单行菜单 */}
        <nav className="hidden items-center gap-6 lg:flex">
          {links.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              className={`${linkCls} ${l.match.startsWith('#') ? '' : pathname === l.match ? activeCls : ''}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        {/* 右侧控制区 */}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {/* 窄屏隐藏这两个选择器（用容器控制显隐，避免和 pillWrap 里的 inline-flex 打架） */}
          <div className="hidden items-center gap-2 sm:flex">
            <span className={pillWrap}>
              {dark && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.9)]" />}
              <select
                value={network.id}
                onChange={(e) => setNetwork(e.target.value as NetworkId)}
                aria-label="network"
                className={selectCls}
              >
                {NETWORK_ORDER.map((id) => (
                  <option key={id} value={id} className="bg-white text-black">
                    {NETWORKS[id].label}
                  </option>
                ))}
              </select>
            </span>

            <span className={pillWrap}>
              <select
                value={lang}
                onChange={(e) => switchLang(e.target.value)}
                aria-label="language"
                className={selectCls}
              >
                <option value="zh" className="bg-white text-black">
                  {t.langZh}
                </option>
                <option value="en" className="bg-white text-black">
                  {t.langEn}
                </option>
              </select>
            </span>
          </div>

          {mounted ? (
            <WalletMultiButton />
          ) : (
            <span
              className={`inline-flex h-[38px] items-center rounded-full px-4 text-[13px] ${
                dark ? 'border border-white/15 text-white/50' : 'border border-black/20 text-black/40'
              }`}
            >
              {t.connect}
            </span>
          )}

          <Link
            href={pathFor(lang, '/launch')}
            className={
              dark
                ? 'flp-btn-primary hidden h-[38px] items-center rounded-[10px] px-4 text-[13px] font-semibold sm:inline-flex'
                : 'hidden text-[13.5px] font-semibold text-green-700 sm:inline-flex'
            }
          >
            <span className="hidden xl:inline">{t.launch}</span>
            <span className="xl:hidden">{t.launchShort}</span>
          </Link>

          {/* 移动端菜单按钮 */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={t.menu}
            aria-expanded={open}
            className={`inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border lg:hidden ${
              dark ? 'border-white/15 text-white/80' : 'border-black/15 text-black/70'
            }`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {open ? <path d="M18 6L6 18M6 6l12 12" /> : <path d="M3 7h18M3 12h18M3 17h18" />}
            </svg>
          </button>
        </div>
      </div>

      {/* 移动端展开面板 */}
      {open && (
        <div
          className={`border-t px-4 pb-5 pt-3 lg:hidden ${
            dark ? 'border-white/10 bg-[#0B0B12]' : 'border-black/10 bg-white'
          }`}
        >
          <div className="grid grid-cols-2 gap-x-4 gap-y-1">
            {links.map((l) => (
              <Link
                key={l.label}
                href={l.href}
                onClick={() => setOpen(false)}
                className={`rounded-md px-2 py-2 text-[14px] ${
                  dark ? 'text-white/75 hover:bg-white/5' : 'text-purple-800 hover:bg-purple-50'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 sm:hidden">
            <span className={pillWrap}>
              <select
                value={network.id}
                onChange={(e) => setNetwork(e.target.value as NetworkId)}
                aria-label="network"
                className={selectCls}
              >
                {NETWORK_ORDER.map((id) => (
                  <option key={id} value={id} className="bg-white text-black">
                    {NETWORKS[id].label}
                  </option>
                ))}
              </select>
            </span>
            <span className={pillWrap}>
              <select
                value={lang}
                onChange={(e) => switchLang(e.target.value)}
                aria-label="language"
                className={selectCls}
              >
                <option value="zh" className="bg-white text-black">
                  {t.langZh}
                </option>
                <option value="en" className="bg-white text-black">
                  {t.langEn}
                </option>
              </select>
            </span>
            <Link
              href={pathFor(lang, '/launch')}
              className="flp-btn-primary ml-auto inline-flex h-[34px] items-center rounded-lg px-3 text-[12.5px] font-semibold"
            >
              {t.launchShort}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
