import type { Metadata } from 'next';
import LaunchContent from '@/components/pages/launch';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'en',
  title: 'Launch a Token | FAIR',
  description:
    'Launch a token on FAIR: fixed-supply Token-2022 mint, Meteora bonding curve, LP locked permanently after graduation.',
  path: '/launch',
  altPath: '/zh/launch',
  altLang: 'zh',
});

export default function Page() {
  return <LaunchContent lang="en" />;
}
