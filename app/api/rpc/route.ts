import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_NETWORK, serverRpcFor, type NetworkId } from '@/lib/networks';
import { bodyLimited, clientIp, crossOrigin, rateLimited } from '@/lib/api-guard';

// G1：只代理读链与发交易必需的方法，其余一律拒（防把本代理当开放 RPC 滥用）。
const ALLOWED_METHODS = new Set([
  'getAccountInfo',
  'getMultipleAccounts',
  'getBalance',
  'getSignatureStatuses',
  'getLatestBlockhash',
  'getSlot',
  'getBlockTime',
  // clone 链防伪（chain-guard 第 3 层）每次加载都会调它核 genesis；
  // 漏在这张名单里会让代理回 403，前端一律判 unreachable → 全站黄条停签名（2026-12-14 生产事故）。
  'getGenesisHash',
  'getTokenAccountBalance',
  // RPC 真名＝sendTransaction（web3.js sendRawTransaction/sendTransaction 与钱包适配器均落到它）。
  'sendTransaction',
  // 10.14 热修：发币/交易链路必需（DBC/CP-AMM SDK 内部＋web3.js 确认策略＋建 mint 租金）。
  // 全为只读或模拟，不放宽写面；限流/同源/64KB 护栏不变。
  // 注意 RPC 真名：租金=getMinimumBalanceForRentExemption（带 ion）；getParsedAccountInfo/
  // getSignatureStatus/getMultipleAccountsInfo 均为客户端包装，底层 RPC 已在名单，不需列。
  'getEpochInfo',
  'getProgramAccounts',
  'getTokenAccountsByOwner',
  'simulateTransaction',
  'getMinimumBalanceForRentExemption',
  'getBlockHeight',
]);
const MAX_BODY = 64 * 1024;

// 全 env 驱动：Helius key（HELIUS_*_KEY）优先，否则 SOLANA_RPC_<NET> / SOLANA_RPC 公共。
// 可选 SOLANA_RPC_<NET>_FALLBACKS（逗号分隔）作限流兜底节点；不配则单节点重试。
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: NextRequest) {
  if (crossOrigin(req)) {
    return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'cross-origin rejected' } }, { status: 403 });
  }
  if (await rateLimited(`rpc:${clientIp(req)}`, 120, 60)) {
    return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'rate limited' } }, { status: 429 });
  }
  const body = await bodyLimited(req, MAX_BODY);
  if (body === null) {
    return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'body too large (max 64KB)' } }, { status: 413 });
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } }, { status: 400 });
  }
  const isBatch = Array.isArray(parsed);
  const calls = Array.isArray(parsed) ? parsed : [parsed];
  if (calls.length > 20) {
    return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'batch too large' } }, { status: 400 });
  }
  for (const c of calls) {
    const m = (c as { method?: unknown })?.method;
    if (typeof m !== 'string' || !ALLOWED_METHODS.has(m)) {
      return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32601, message: `method not allowed: ${String(m)}` } }, { status: 403 });
    }
  }
  // 缺 net 参数时跟随站点默认网络（主网），不再硬编码 devnet。
  const net = (new URL(req.url).searchParams.get('net') || DEFAULT_NETWORK) as NetworkId;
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
  const usableRpcResponse = (text: string): boolean => {
    try {
      const parsedResp: unknown = JSON.parse(text);
      if (isBatch) {
        return Array.isArray(parsedResp) && parsedResp.length > 0 && parsedResp.every(
          (entry) => entry !== null && typeof entry === 'object' && (entry as { jsonrpc?: unknown }).jsonrpc === '2.0',
        );
      }
      return parsedResp !== null && typeof parsedResp === 'object' && !Array.isArray(parsedResp)
        && (parsedResp as { jsonrpc?: unknown }).jsonrpc === '2.0';
    } catch {
      return false;
    }
  };
  const nodes = [primary, ...fallbacks];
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
        if (up.ok && usableRpcResponse(text)) {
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