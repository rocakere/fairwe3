import type { Metadata } from 'next';
import ExplorePage from '@/components/pages/explore';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'zh',
  title: '代币广场 | FAIR',
  description:
    'FAIR 上发射的全部代币，按曲线进度与成交量浏览；供应量、价格与销毁数据实时从 Solana 链上读取。',
  path: '/zh/explore',
  altPath: '/explore',
  altLang: 'en',
});

export default function Page() {
  return <ExplorePage lang="zh" />;
}
