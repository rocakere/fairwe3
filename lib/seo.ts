import type { Metadata } from 'next';

// 全站唯一的对外域名（canonical / OG / sitemap 都以它为基准，末尾不带斜杠）
export const SITE_URL = 'https://fairbackers.com';
export const SITE_NAME = 'FAIR';
export const OG_IMAGE_EN = '/og/fair-og.png';
export const OG_IMAGE_ZH = '/og/fair-og-zh.png';

type PageMetaInput = {
  lang: 'en' | 'zh';
  /** 完整标题，例如 '代币广场 | FAIR'，不再套模板 */
  title: string;
  description: string;
  /** 当前语言的路径，例如 '/zh/explore' */
  path: string;
  /** 另一种语言的对应路径；没有对应页（如 token 详情）就不传 */
  altPath?: string;
  altLang?: 'en' | 'zh';
  /** null = 交给同目录的 opengraph-image 文件约定生成 */
  image?: string | null;
  noindex?: boolean;
};

/** 统一生成页面 metadata：canonical + hreflang + OG + Twitter 卡 */
export function pageMetadata({
  lang,
  title,
  description,
  path,
  altPath,
  altLang,
  image,
  noindex,
}: PageMetaInput): Metadata {
  const img = image === undefined ? (lang === 'zh' ? OG_IMAGE_ZH : OG_IMAGE_EN) : image;
  const languages: Record<string, string> = {};
  if (altPath && altLang) {
    languages[altLang === 'zh' ? 'zh-CN' : 'en-US'] = altPath;
    languages[lang === 'zh' ? 'zh-CN' : 'en-US'] = path;
  }
  languages['x-default'] = lang === 'zh' ? altPath ?? path : path;

  const images = img ? [{ url: img, width: 1200, height: 630, alt: SITE_NAME }] : undefined;

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: path,
      ...(altPath ? { languages } : {}),
    },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title,
      description,
      url: path,
      locale: lang === 'zh' ? 'zh_CN' : 'en_US',
      ...(altPath ? { alternateLocale: [lang === 'zh' ? 'en_US' : 'zh_CN'] } : {}),
      ...(images ? { images } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      site: '@fairbackers',
      creator: '@fairbackers',
      title,
      description,
      ...(img ? { images: [img] } : {}),
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
