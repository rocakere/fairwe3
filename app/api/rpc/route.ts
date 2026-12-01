import { NextRequest, NextResponse } from 'next/server';

const UPSTREAM =
  process.env.DEVNET_RPC_UPSTREAM ||
  'https://devnet.helius-rpc.com/?api-key=REDACTED';

export async function POST(req: NextRequest) {
  const body = await req.text();
  const upstream = await fetch(UPSTREAM, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
  const text = await upstream.text();
  return new NextResponse(text, {
    status: upstream.status,
    headers: { 'Content-Type': 'application/json' },
  });
}