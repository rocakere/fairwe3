import { NextRequest, NextResponse } from 'next/server';

// 全公共 devnet 节点（无 key）。公共端点限流重，按序重试 + 多节点兜底。
const NODES = [
  process.env.DEVNET_RPC_UPSTREAM || 'https://api.devnet.solana.com',
  'https://rpc.ankr.com/solana_devnet',
  'https://solana-devnet.g.alchemy.com/v2/demo',
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: NextRequest) {
  const body = await req.text();
  let lastText = '';
  let lastStatus = 502;
  for (const node of NODES) {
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
        // 只接受真正的 JSON-RPC 响应；限流/额度耗尽的纯文本或错误页跳过
        if (up.ok && text.trimStart().startsWith('{') && text.includes('"jsonrpc"')) {
          return new NextResponse(text, {
            status: up.status,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      } catch {
        /* 网络错误，换节点/重试 */
      }
      await sleep(250 * (attempt + 1));
    }
  }
  return new NextResponse(lastText || '{"jsonrpc":"2.0","id":null,"error":{"code":-32000,"message":"all public devnet nodes unavailable"}}', {
    status: lastStatus,
    headers: { 'Content-Type': 'application/json' },
  });
}