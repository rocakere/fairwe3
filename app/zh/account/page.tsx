import type { Metadata } from 'next';
import NotePage from '@/components/pages/note';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  lang: 'zh',
  title: '我的账户 | FAIR',
  description: '连接钱包查看你在 FAIR 的发射记录与持仓。',
  path: '/zh/account',
  noindex: true,
});

export default function Page() {
  return <NotePage lang="zh" kind="account" />;
}
