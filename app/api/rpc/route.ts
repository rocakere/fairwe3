import { NextRequest, NextResponse } from 'next/server';
import { serverRpcFor, type NetworkId } from '@/lib/networks';

// 全 env 驱动：Helius key（HELIUS_*_KEY）优先，否则 SOLANA_RPC_<NET> / SOLANA_RPC 公共。
// 可选 SOLANA_RPC_<NET>_FALLBACKS（逗号分隔）作限流兜底节点；不配则单节点重试。
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: NextRequest) {
  const net = (new URL(req.url).searchParams.get('net') || 'devnet') as NetworkId;
  const primary = serverRpcFor(net);
  if (!primary) {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32000, message: `missing env SOLANA_RPC_${net.toUpperCase()} or HELIUS_${net.toUpperCase()}_KEY` } },
      { status: 500 },
    );
  }
  const fallbacks = (process.env[`SOLANA_RPC_${net.toUpperCase()}_FALLBACKS`] || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const nodes = [primary, ...fallbacks];
  const body = await req.text();
  let lastText = '';
  let lastStatus = 502;
  for (const node of nodes) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const up = await fetch(node, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        });
        const text = await up.text();
        lastText = text;
        lastStatus = up.status;
        if (up.ok && text.trimStart().startsWith('{') && text.includes('"jsonrpc"')) {
          return new NextResponse(text, { status: up.status, headers: { 'Content-Type': 'application/json' } });
        }
      } catch {
        /* 网络错误，重试/换节点 */
      }
      await sleep(250 * (attempt + 1));
    }
  }
  return new NextResponse(
    lastText || '{"jsonrpc":"2.0","id":null,"error":{"code":-32000,"message":"rpc nodes unavailable"}}',
    { status: lastStatus, headers: { 'Content-Type': 'application/json' } },
  );
}