import type { Metadata } from 'next';
import ExplorePage from '@/components/pages/explore';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'en',
  title: 'Token Market | FAIR',
  description:
    'Every token launched on FAIR, ranked by bonding-curve progress and volume. Supply, price and burn data read live from Solana.',
  path: '/explore',
  altPath: '/zh/explore',
  altLang: 'zh',
});

export default function Page() {
  return <ExplorePage lang="en" />;
}
