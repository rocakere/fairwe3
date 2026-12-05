import type { Metadata } from 'next';
import WhitepaperPage from '@/components/pages/whitepaper';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'en',
  title: 'Whitepaper | FAIR',
  description:
    'FAIR protocol design: fixed supply, no pre-mine, fee and burn mechanics, Meteora DBC launch and DAMM v2 migration.',
  path: '/whitepaper',
  altPath: '/zh/whitepaper',
  altLang: 'zh',
});

export default function Page() {
  return <WhitepaperPage lang="en" />;
}
