'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { dict, langFromPath, pathFor } from '@/lib/i18n';
import { REPO_CONTRACT, REPO_SITE } from '@/lib/repo';
import { ECOSYSTEM, TOOLS } from '@/lib/ecosystem';
import { AUDIT } from '@/lib/audit-summary';
import { PROGRAM_ID } from '@/lib/addresses';

function XIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}
function TgIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
    </svg>
  );
}

export default function Footer() {
  const pathname = usePathname() || '/';
  const lang = langFromPath(pathname);
  const t = dict[lang].footer;
  const docsHref = lang === 'zh' ? '/zh/whitepaper' : '/whitepaper';
  // 全站深色：浅色页脚分支暂时保留（未启用）。
  const dark: boolean = true;

  if (!dark) {
    return (
      <footer className="mt-20 border-t border-black/10 py-10 text-sm text-black/50">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 md:flex-row">
          <div>{t.tagline}</div>
          <div className="flex flex-wrap items-center gap-6">
            <a href={REPO_CONTRACT} target="_blank" rel="noopener noreferrer" className="hover:text-purple-700">{t.contractRepo}</a>
            <a href={REPO_SITE} target="_blank" rel="noopener noreferrer" className="hover:text-purple-700">{t.siteRepo}</a>
            <a href={docsHref} className="hover:text-purple-700">{t.docs}</a>
            <a
              href="https://x.com/fairbackers"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-green-600"
            >
              <XIcon />
              {t.x}
            </a>
            <a
              href="https://t.me/FAIRProtocolOfficial"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-sky-600"
            >
              <TgIcon />
              {t.telegram}
            </a>
          </div>
          <div className="text-xs text-black/40">{t.risk}</div>
        </div>
        <div className="mx-auto mt-6 flex max-w-7xl flex-col items-center gap-1 border-t border-black/10 pt-6 text-xs text-black/40 md:flex-row md:justify-center md:gap-6">
          <span>{t.dev}</span>
          <span>{t.contact}</span>
        </div>
      </footer>
    );
  }

  /* ---------- 首页深色页脚：4 列 + 生态/工具外链 + 构建信息 ---------- */
  const colTitle = 'text-[11px] uppercase tracking-[0.11em] text-white/35';
  const colLink = 'block py-[5px] text-[13px] text-white/60 transition-colors hover:text-white';

  return (
    <footer className="border-t border-white/10 bg-[#06060A] pb-9 pt-16 text-white">
      <div className="mx-auto w-full max-w-[1160px] px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Link href={pathFor(lang)} className="flex items-center gap-2">
              <span className="text-lg font-bold text-white">FAIR</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="FAIR Logo" width={22} height={32} className="h-7 w-auto object-contain" />
            </Link>
            <p className="mt-4 max-w-[280px] text-[13px] leading-6 text-white/45">{t.brandDesc}</p>
            <div className="mt-5 flex gap-2">
              {[
                { href: 'https://x.com/fairbackers', label: 'X', icon: <XIcon /> },
                { href: 'https://t.me/FAIRProtocolOfficial', label: 'Telegram', icon: <TgIcon /> },
                { href: REPO_SITE, label: 'GitHub', icon: <span className="text-[10px] font-bold">GH</span> },
                { href: AUDIT.manifest, label: 'Arweave', icon: <span className="text-[10px] font-bold">AR</span> },
              ].map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-white/55 transition-colors hover:border-white/25 hover:bg-white/5 hover:text-white"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          <div>
            <div className={colTitle}>{t.colProtocol}</div>
            <div className="mt-3">
              <Link href={pathFor(lang)} className={colLink}>{t.overview}</Link>
              <Link href={docsHref} className={colLink}>{t.docs}</Link>
              <Link href={pathFor(lang, '/audit')} className={colLink}>{t.securityReview}</Link>
              <Link href={pathFor(lang, '/explore')} className={colLink}>{dict[lang].nav.explore}</Link>
              <Link href={pathFor(lang, '/help')} className={colLink}>{dict[lang].nav.help}</Link>
            </div>
          </div>

          <div>
            <div className={colTitle}>{t.colEcosystem}</div>
            <div className="mt-3">
              {ECOSYSTEM.map((e) => (
                <a key={e.name} href={e.href} target="_blank" rel="noopener noreferrer" className={colLink}>
                  {e.name} <span className="text-[10px] text-white/25">↗</span>
                </a>
              ))}
            </div>
          </div>

          <div>
            <div className={colTitle}>{t.colTools}</div>
            <div className="mt-3">
              {TOOLS.map((e) => (
                <a key={e.name} href={e.href} target="_blank" rel="noopener noreferrer" className={colLink}>
                  {e.name} <span className="text-[10px] text-white/25">↗</span>
                </a>
              ))}
              <a href={REPO_CONTRACT} target="_blank" rel="noopener noreferrer" className={colLink}>
                {t.contractRepo} <span className="text-[10px] text-white/25">↗</span>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-[12px] text-white/35 md:flex-row md:items-center md:justify-between">
          <span>
            {t.copyright} · {t.dev} · {t.contact}
          </span>
          <span className="font-mono text-[11px] text-white/30">
            {t.buildLabel} {AUDIT.sourceCommit} · program {PROGRAM_ID.slice(0, 6)}…{PROGRAM_ID.slice(-6)}
          </span>
        </div>
        <p className="mt-3 text-[11.5px] leading-5 text-white/30">{t.risk}</p>
      </div>
    </footer>
  );
}
