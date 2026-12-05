import type { Metadata } from 'next';
import HelpPage from '@/components/pages/help';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'zh',
  title: '帮助中心 | FAIR',
  description: 'FAIR 常见问题：代币参数、手续费分配、销毁机制、钱包连接与发射步骤。',
  path: '/zh/help',
  altPath: '/help',
  altLang: 'en',
});

export default function Page() {
  return <HelpPage lang="zh" />;
}
