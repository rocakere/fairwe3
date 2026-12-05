import type { Metadata } from 'next';
import LaunchContent from '@/components/pages/launch';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'zh',
  title: '发射代币 | FAIR',
  description:
    '在 FAIR 发射代币：固定总量 Token-2022、Meteora 曲线池、毕业后 LP 永久锁定。',
  path: '/zh/launch',
  altPath: '/launch',
  altLang: 'en',
});

export default function Page() {
  return <LaunchContent lang="zh" />;
}
