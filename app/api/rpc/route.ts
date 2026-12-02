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
  // 上游额度耗尽/限流时返回纯文本（如 "max usage reached"），转公共 RPC 兜底
  if (!upstream.ok || !text.trimStart().startsWith('{')) {
    const fallback = await fetch('https://api.devnet.solana.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    return new NextResponse(await fallback.text(), {
      status: fallback.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return new NextResponse(text, {
    status: upstream.status,
    headers: { 'Content-Type': 'application/json' },
  });
}