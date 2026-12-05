import type { Metadata } from 'next';
import AuditPage from '@/components/pages/audit';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'en',
  title: 'Security Review | FAIR',
  description:
    'Internal security review and on-chain regression for the FAIR protocol. Not a third-party audit.',
  path: '/audit',
  altPath: '/zh/audit',
  altLang: 'zh',
});

export default function Page() {
  return <AuditPage lang="en" />;
}
