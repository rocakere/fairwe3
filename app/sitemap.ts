import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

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
