import type { Metadata } from 'next';
import NotePage from '@/components/pages/note';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'en',
  title: 'My Account | FAIR',
  description: 'Wallet-connected view of your FAIR launches and holdings.',
  path: '/account',
  noindex: true,
});

export default function Page() {
  return <NotePage lang="en" kind="account" />;
}
