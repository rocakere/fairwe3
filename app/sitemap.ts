import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

// 只列稳定页面；/token/<mint> 是链上动态页，靠代币广场内链与 Google 自然发现，
// 避免 sitemap 每次请求都去扫链（公共 RPC 全量扫描很贵）。
const ROUTES = ['', '/explore', '/whitepaper', '/audit', '/help', '/launch'];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const route of ROUTES) {
    const priority = route === '' ? 1 : 0.8;
    entries.push({
      url: `${SITE_URL}${route || '/'}`,
      lastModified,
      changeFrequency: 'weekly',
      priority,
    });
    entries.push({
      url: `${SITE_URL}/zh${route}`,
      lastModified,
      changeFrequency: 'weekly',
      priority,
    });
  }

  return entries;
}
