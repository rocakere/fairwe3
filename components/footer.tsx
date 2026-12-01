'use client';
import { usePathname } from 'next/navigation';
import { dict, langFromPath } from '@/lib/i18n';
import { REPO_CONTRACT, REPO_SITE } from '@/lib/repo';

export default function Footer() {
  const pathname = usePathname() || '/';
  const t = dict[langFromPath(pathname)].footer;

  return (
    <footer className="mt-20 border-t border-black/10 py-10 text-sm text-black/50">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 md:flex-row">
        <div>{t.tagline}</div>
        <div className="flex gap-6">
          <a href={REPO_CONTRACT} target="_blank" rel="noopener noreferrer" className="hover:text-purple-700">{t.contractRepo}</a>
          <a href={REPO_SITE} target="_blank" rel="noopener noreferrer" className="hover:text-purple-700">{t.siteRepo}</a>
          <span className="cursor-not-allowed text-black/30">{t.docs}</span>
          <a
            href="https://x.com/fairbackers"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-green-600"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            {t.x}
          </a>
          <span className="cursor-not-allowed text-black/30">{t.discord}</span>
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
