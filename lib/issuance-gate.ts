import { NextResponse } from 'next/server';

export type IssuanceMode = 'closed' | 'mother-only' | 'open';

export function getIssuanceMode(): IssuanceMode {
  const raw = (process.env.FAIR_ISSUANCE_MODE || 'closed').trim().toLowerCase();
  if (raw === 'open') return 'open';
  if (raw === 'mother-only') return 'mother-only';
  return 'closed';
}

export function publicIssuanceBlocked(): NextResponse | null {
  const mode = getIssuanceMode();
  if (mode === 'open') return null;
  return NextResponse.json(
    { error: 'issuance is closed on this server', mode },
    { status: 403, headers: { 'cache-control': 'no-store' } },
  );
}