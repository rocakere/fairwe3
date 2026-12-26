import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_NETWORK, isNetworkId, serverRpcFor, type NetworkId } from '@/lib/networks';
import { bodyLimited, clientIp, crossOrigin, rateLimited } from '@/lib/api-guard';

const ALLOWED_METHODS = new Set([
  'getAccountInfo',
  'getMultipleAccounts',
  'getBalance',
  'getSignatureStatuses',
  'getTransaction',
  'getLatestBlockhash',
  'getSlot',
  'getBlockTime',
  'getGenesisHash',
  'getTokenAccountBalance',
  'sendTransaction',
  'getEpochInfo',
  'getProgramAccounts',
  'getTokenAccountsByOwner',
  'simulateTransaction',
  'getMinimumBalanceForRentExemption',
  'getBlockHeight',
]);
const MAX_BODY = 64 * 1024;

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
  // 网络必须来自 NETWORK_ORDER：否则前端隐藏了 devnet 入口，这条代理仍能被
  // 直接构造 ?net=devnet 用来打 devnet（等同留了一条后门）。
  const rawNet = new URL(req.url).searchParams.get('net') || DEFAULT_NETWORK;
  const net = (isNetworkId(rawNet) ? rawNet : DEFAULT_NETWORK) as NetworkId;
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
      }
      await sleep(250 * (attempt + 1));
    }
  }
  return new NextResponse(
    lastText || '{"jsonrpc":"2.0","id":null,"error":{"code":-32000,"message":"rpc nodes unavailable"}}',
    { status: lastStatus, headers: { 'Content-Type': 'application/json' } },
  );
}