import type { Metadata } from 'next';
import AuditPage from '@/components/pages/audit';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'zh',
  title: '安全审查 | FAIR',
  description: 'FAIR 协议内部安全审查与链上回归结果，非第三方审计。',
  path: '/zh/audit',
  altPath: '/audit',
  altLang: 'en',
});

export default function Page() {
  return <AuditPage lang="zh" />;
}
