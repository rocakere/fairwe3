import type { Metadata } from 'next';
import HelpPage from '@/components/pages/help';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'en',
  title: 'Help Center | FAIR',
  description:
    'FAIR FAQ: token parameters, fee allocation, burn mechanics, wallet connection and launch steps.',
  path: '/help',
  altPath: '/zh/help',
  altLang: 'zh',
});

export default function Page() {
  return <HelpPage lang="en" />;
}
