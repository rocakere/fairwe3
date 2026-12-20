import { NextResponse } from 'next/server';
import { getIssuanceMode } from '@/lib/issuance-gate';

export async function GET() {
  return NextResponse.json(
    { mode: getIssuanceMode() },
    { headers: { 'cache-control': 'no-store' } },
  );
}