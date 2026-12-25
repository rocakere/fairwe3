import type { Metadata } from 'next';

export const SITE_URL = 'https://fairbackers.com';
export const SITE_NAME = 'FAIR';
export const OG_IMAGE_EN = '/og/fair-og.png';
export const OG_IMAGE_ZH = '/og/fair-og-zh.png';

type PageMetaInput = {
  lang: 'en' | 'zh';
  title: string;
  description: string;
  path: string;
  altPath?: string;
  altLang?: 'en' | 'zh';
  image?: string | null;
  noindex?: boolean;
};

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
