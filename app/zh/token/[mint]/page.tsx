import TokenDetail from '@/components/token-detail';

export const instant = false;

export default async function Page({ params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  return <TokenDetail mint={mint} lang="zh" />;
}