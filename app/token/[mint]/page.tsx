import type { Metadata } from 'next';
import TokenDetail from '@/components/token-detail';
import { getTokenMeta } from '@/lib/token-meta';
import { pageMetadata } from '@/lib/seo';

export const instant = false;

const shortMint = (m: string) => `${m.slice(0, 4)}…${m.slice(-4)}`;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ mint: string }>;
}): Promise<Metadata> {
  const { mint } = await params;
  const meta = await getTokenMeta(mint).catch(() => null);

  const name = (meta?.name ?? '').trim().slice(0, 40);
  const symbol = (meta?.symbol ?? '').trim().slice(0, 16);
  const label = name && symbol ? `${name} (${symbol})` : name || symbol || `Token ${shortMint(mint)}`;

  return pageMetadata({
    lang: 'en',
    title: `${label} | FAIR`,
    description: `${label} on FAIR — fair launch on Solana. Contract ${mint}; supply, price and burn data read live from chain.`,
    path: `/token/${mint}`,
    // 交给同目录的 opengraph-image.tsx 现画（带币名、符号和 logo）
    image: null,
  });
}

export default async function Page({ params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  return <TokenDetail mint={mint} lang="en" />;
}
