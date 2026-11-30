'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/** /zh/* 页面把 <html lang> 设为 zh-CN，其余（默认英文）保持 en。 */
export default function HtmlLang() {
  const pathname = usePathname();
  useEffect(() => {
    document.documentElement.lang = pathname?.startsWith('/zh') ? 'zh-CN' : 'en';
  }, [pathname]);
  return null;
}