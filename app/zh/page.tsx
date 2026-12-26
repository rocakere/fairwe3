import type { Metadata } from 'next';
import HomeContent from '@/components/pages/home';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'zh',
  title: 'Fairbackers (FAIR) — Solana 公平发射协议',
  description:
    'Solana 上的公平发射协议：总量固定 10 亿、无预挖、mint 与 freeze 权限已弃、LP 永久锁定；发射与交易数据全部从链上读取。',
  path: '/zh',
  altPath: '/',
  altLang: 'en',
});

export default function Page() {
  return <HomeContent lang="zh" />;
}
