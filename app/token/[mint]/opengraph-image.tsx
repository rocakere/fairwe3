import { renderTokenOg, OG_CONTENT_TYPE, OG_SIZE } from '@/lib/token-og';

export const alt = 'FAIR token';
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  return renderTokenOg(mint);
}
