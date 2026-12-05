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
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}
function TgIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
    </svg>
  );
}

function GhIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.73.5.5 5.73.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.18-1.49 3.14-1.18 3.14-1.18.63 1.59.24 2.76.12 3.05.74.8 1.19 1.83 1.19 3.09 0 4.41-2.7 5.38-5.26 5.67.41.36.78 1.06.78 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.66.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5z" />
    </svg>
  );
}

/** 合约仓用代码括号，和站点仓的 Octocat 一眼可分 */
function CodeIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 3.5c-2.2 0-3.2 1-3.2 3.2v2.6c0 1.5-.8 2.3-2.3 2.7 1.5.4 2.3 1.2 2.3 2.7v2.6c0 2.2 1 3.2 3.2 3.2" />
      <path d="M15 3.5c2.2 0 3.2 1 3.2 3.2v2.6c0 1.5.8 2.3 2.3 2.7-1.5.4-2.3 1.2-2.3 2.7v2.6c0 2.2-1 3.2-3.2 3.2" />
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
              <img src="/logo-mark.png" alt="FAIR Logo" width={32} height={32} className="h-8 w-auto object-contain" />
            </Link>
            <p className="mt-4 max-w-[280px] text-[13px] leading-6 text-white/45">{t.brandDesc}</p>
            <div className="mt-5 flex gap-2">
              {[
                { href: 'https://x.com/fairbackers', label: 'X', icon: <XIcon /> },
                { href: 'https://t.me/FAIRProtocolOfficial', label: 'Telegram', icon: <TgIcon /> },
                // 两个仓都放出来：站点/前端仓 + 合约公开镜像仓
                { href: REPO_SITE, label: 'GitHub · site', icon: <GhIcon /> },
                { href: REPO_CONTRACT, label: 'GitHub · contract', icon: <CodeIcon /> },
              ].map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  title={s.label}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-white/[0.03] text-white/75 transition-colors hover:border-white/30 hover:bg-white/[0.08] hover:text-white"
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
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[12.5px] text-white/40 md:justify-end">
            <a
              href={`${REPO_CONTRACT}/commit/${AUDIT.sourceCommit}`}
              target="_blank"
              rel="noopener noreferrer"
              title={`${REPO_CONTRACT}/commit/${AUDIT.sourceCommit}`}
              className="transition-colors hover:text-white"
            >
              {t.buildLabel} <span className="text-white/70">{AUDIT.sourceCommit}</span>
            </a>
            <span aria-hidden className="hidden text-white/20 md:inline">·</span>
            <a
              href={`https://solscan.io/account/${PROGRAM_ID}?cluster=devnet`}
              target="_blank"
              rel="noopener noreferrer"
              title={`Solscan · ${PROGRAM_ID}`}
              className="break-all transition-colors hover:text-white"
            >
              program <span className="text-white/70">{PROGRAM_ID}</span>
            </a>
          </span>
        </div>
        <p className="mt-3 text-[11.5px] leading-5 text-white/30">{t.risk}</p>
      </div>
    </footer>
  );
}
