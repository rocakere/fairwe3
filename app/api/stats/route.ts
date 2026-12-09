import { NextResponse } from 'next/server';
import { Connection, PublicKey } from '@solana/web3.js';
import { DEFAULT_NETWORK, NETWORKS, isNetworkId, serverRpcFor } from '@/lib/networks';

/**
 * v1 没有独立的 stats 账户：发币数记在 config.token_count（含母币），
 * 所以 launched = token_count - 1。raisedSol 在 v1 没有链上累计口径，返回 null，
 * 页面按 /api/pools 的成交额聚合展示。
 * 服务端可用非 NEXT_PUBLIC 的 SOLANA_RPC_* 变量（带 key 的 RPC 放这里，不进前端包）。
 */
const CONFIG_TOKEN_COUNT_OFFSET = 376; // Config: 8 字节判别器 + 字段顺序，token_count 在 376..384

export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = url.searchParams.get('net') ?? '';
  const net = isNetworkId(raw) ? raw : DEFAULT_NETWORK;
  const cfg = NETWORKS[net];
  const empty = { launched: null, raisedSol: null, net };

  const rpc = serverRpcFor(net) || cfg.rpc;
  if (!rpc) throw new Error(`missing env SOLANA_RPC_${net.toUpperCase()} or HELIUS key`);
  try {
    const conn = new Connection(rpc, 'confirmed');

    // 旧世界（有独立 stats 账户）走老逻辑，新世界走 config。
    if (cfg.statsPda) {
      const info = await conn.getAccountInfo(new PublicKey(cfg.statsPda));
      if (!info) return NextResponse.json(empty);
      const data = Buffer.from(info.data);
      return NextResponse.json({
        launched: Number(data.readBigUInt64LE(8)),
        raisedSol: Number(data.readBigUInt64LE(16)) / 1e9,
        net,
      });
    }

    const [configPda] = PublicKey.findProgramAddressSync(
      [Buffer.from('config')],
      new PublicKey(cfg.programId),
    );
    const info = await conn.getAccountInfo(configPda, 'confirmed');
    if (!info || info.data.length < CONFIG_TOKEN_COUNT_OFFSET + 8) return NextResponse.json(empty);
    const tokenCount = Buffer.from(info.data).readBigUInt64LE(CONFIG_TOKEN_COUNT_OFFSET);
    return NextResponse.json({
      launched: Math.max(0, Number(tokenCount) - 1), // 扣掉母币
      raisedSol: null,
      net,
    });
  } catch {
    return NextResponse.json(empty);
  }
}
