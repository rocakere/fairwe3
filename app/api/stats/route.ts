import { NextResponse } from 'next/server';
import { Connection, PublicKey } from '@solana/web3.js';
import { DEFAULT_NETWORK, NETWORKS, isNetworkId, serverRpcFor } from '@/lib/networks';

const CONFIG_TOKEN_COUNT_OFFSET = 376;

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
      launched: Math.max(0, Number(tokenCount) - 1),
      raisedSol: null,
      net,
    });
  } catch {
    return NextResponse.json(empty);
  }
}
