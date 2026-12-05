import type { Metadata } from 'next';
import WhitepaperPage from '@/components/pages/whitepaper';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'zh',
  title: '白皮书 | FAIR',
  description:
    'FAIR 协议设计：固定总量、无预挖、手续费与销毁机制、Meteora DBC 发射与 DAMM v2 迁移。',
  path: '/zh/whitepaper',
  altPath: '/whitepaper',
  altLang: 'en',
});

export default function Page() {
  return <WhitepaperPage lang="zh" />;
}
