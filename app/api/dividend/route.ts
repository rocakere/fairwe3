import { NextRequest, NextResponse, connection } from 'next/server';
import { list } from '@vercel/blob';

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
    return NextResponse.json({
      ok: true,
      round: meta.round,
      amount: entry.amount,
      proof: entry.proof,
      root: meta.root,
      programId: meta.programId,
    });
  } catch (e) {
    return NextResponse.json({ ok: false, round: null, error: String(e) }, { status: 500 });
  }
}