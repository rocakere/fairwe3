import { NextRequest, NextResponse, connection } from 'next/server';
import { list } from '@vercel/blob';
import { Connection, PublicKey } from '@solana/web3.js';
import { getNetwork, isNetworkId } from '@/lib/networks';

/**
 * 分红申领查询（决策 11 / Q3）：快照脚本把每轮 Merkle 树上传到 Vercel Blob
 * （dividend/latest.json），这里按钱包返回 { round, amount, proof, root, programId }。
 * 前端拿 proof 直接发 claim_dividend，无需重新部署网站。
 * 注：项目开了 cacheComponents，不能用 `export const dynamic`，改用 connection()
 * 把请求标记为动态，否则构建会直接失败、线上部署不更新。
 */
export async function GET(req: NextRequest) {
  await connection();
  const wallet = req.nextUrl.searchParams.get('wallet');
  if (!wallet) {
    return NextResponse.json({ ok: false, round: null, error: 'wallet required' }, { status: 400 });
  }
  try {
    const { blobs } = await list({ prefix: 'dividend/latest' });
    if (!blobs.length) {
      return NextResponse.json({ ok: true, round: null, reason: 'no round yet' });
    }
    const res = await fetch(blobs[0].url, { cache: 'no-store' });
    const meta = await res.json();
    const entry = meta?.claims?.[wallet];
    if (!entry) {
      return NextResponse.json({ ok: true, round: meta.round ?? null, reason: 'not in this round' });
    }
    // 读链上 claim_record 判断是否已申领（零风险方案：不改合约，仅显示状态防重复点）
    let claimed = false;
    try {
      const netId = req.nextUrl.searchParams.get('net') || 'devnet';
      const rpc = getNetwork(isNetworkId(netId) ? netId : 'devnet').rpc;
      const conn = new Connection(rpc, 'confirmed');
      const prog = new PublicKey(meta.programId);
      const rl = Buffer.alloc(8);
      rl.writeBigUInt64LE(BigInt(meta.round));
      const [cr] = PublicKey.findProgramAddressSync(
        [Buffer.from('claim'), rl, new PublicKey(wallet).toBuffer()],
        prog,
      );
      const acc = await conn.getAccountInfo(cr);
      claimed = !!acc && Buffer.from(acc.data).readBigUInt64LE(48) > 0n;
    } catch {
      /* 读不到就按未申领显示，不挡查询 */
    }
    return NextResponse.json({
      ok: true,
      round: meta.round,
      amount: entry.amount,
      proof: entry.proof,
      root: meta.root,
      programId: meta.programId,
      claimed,
    });
  } catch (e) {
    return NextResponse.json({ ok: false, round: null, error: String(e) }, { status: 500 });
  }
}