import type { Metadata } from 'next';
import HomeContent from '@/components/pages/home';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'en',
  title: 'FAIR — Fair Launch Protocol on Solana',
  description:
    'Fair-launch protocol on Solana: fixed 1B supply, no pre-mine, mint and freeze authority revoked, LP locked forever. Launch or trade — every number is read from chain.',
  path: '/',
  altPath: '/zh',
  altLang: 'zh',
});

export default function Page() {
  return <HomeContent lang="en" />;
}
