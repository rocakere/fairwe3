'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/** /en/* 页面把 <html lang> 设为 en，其余保持 zh-CN（决策 17）。 */
export default function HtmlLang() {
  const pathname = usePathname();
  useEffect(() => {
    document.documentElement.lang = pathname?.startsWith('/en') ? 'en' : 'zh-CN';
  }, [pathname]);
  return null;
}