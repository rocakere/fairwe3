import { NextRequest, NextResponse, connection } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { list } from "@vercel/blob";
import { Connection, PublicKey } from "@solana/web3.js";
import { DEFAULT_NETWORK, getNetwork, isNetworkId, rpcEndpointFor } from "@/lib/networks";
import { DIVIDEND_ROUND_OFF, SEED_DIVIDEND_CLAIM, SEED_DIVIDEND_ROUND } from "@/lib/layout";

type RoundFile = {
  round: number;
  root: string;
  programId: string;
  claims?: Record<string, { amount: number; proof: string[] }>;
};

async function roundUrls(): Promise<string[]> {
  const urls: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: "dividend/round-", limit: 1000, cursor });
    urls.push(...page.blobs.map((b) => b.url));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  if (!urls.length) {
    const legacy = await list({ prefix: "dividend/latest" });
    if (legacy.blobs[0]) urls.push(legacy.blobs[0].url);
  }
  return urls;
}

/** 站点自带的静态归档（public/dividend/round-<id>.json），不依赖 Blob 凭据。 */
function staticRoundFiles(): string[] {
  try {
    const dir = path.join(process.cwd(), "public", "dividend");
    return fs.readdirSync(dir).filter((f) => /^round-\d+\.json$/.test(f));
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  await connection();
  const wallet = req.nextUrl.searchParams.get("wallet") ?? "";
  const netParam = req.nextUrl.searchParams.get("net") ?? DEFAULT_NETWORK;
  const netId = isNetworkId(netParam) ? netParam : DEFAULT_NETWORK;
  const network = getNetwork(netId);
  // Invalid wallet is a client error, not a server fault.
  let owner: PublicKey;
  try {
    owner = new PublicKey(wallet);
  } catch {
    return NextResponse.json({ ok: false, claims: [], error: "无效钱包地址" }, { status: 400 });
  }
  try {
    const programId = new PublicKey(network.programId);
    // Blob 归档与站点静态归档同时生效：任一侧不可用都不能把申领列表整体拖垮。
    let urls: string[] = staticRoundFiles().map((f) => `${req.nextUrl.origin}/dividend/${f}`);
    try {
      urls = [...(await roundUrls()), ...urls];
    } catch (e) {
      if (!urls.length) {
        return NextResponse.json({ ok: false, claims: [], error: `归档服务不可用: ${String(e)}` }, { status: 503 });
      }
    }
    // One bad / missing / duplicate round must not take down the whole claim list.
    const files: RoundFile[] = [];
    let skipped = 0;
    for (const url of urls) {
      try {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) { skipped++; continue; }
        const meta = (await response.json()) as RoundFile;
        if (!Number.isSafeInteger(meta.round) || meta.round < 0 || typeof meta.root !== "string" || !meta.root) { skipped++; continue; }
        files.push(meta);
      } catch {
        skipped++;
      }
    }
    files.sort((a, b) => b.round - a.round);
    const seen = new Set<number>();
    const rounds = files.filter((f) => (seen.has(f.round) ? (skipped++, false) : (seen.add(f.round), true)));
    // 先按钱包筛出候选轮次，再回链核对 DividendRound：同一 Program ID 在 devnet / mainnet
    // 派生出的 PDA 地址相同，但账户只存在于发轮的那条链上。只信归档会把 devnet 的轮次
    // 显示到 mainnet（2026-12-19 修复）；以本网络链上账户存在且 root 一致为准，跨网不串。
    const conn = new Connection(rpcEndpointFor(network), "confirmed");
    const candidates = rounds.flatMap((meta) => {
      if (meta.programId !== network.programId) return [];
      const entry = meta.claims?.[wallet];
      if (!entry || !Number.isSafeInteger(entry.amount) || entry.amount <= 0) return [];
      const roundLe = Buffer.alloc(8);
      roundLe.writeBigUInt64LE(BigInt(meta.round));
      const [roundPda] = PublicKey.findProgramAddressSync(
        [Buffer.from(SEED_DIVIDEND_ROUND), roundLe],
        programId,
      );
      return [{ meta, entry, roundLe, roundPda }];
    });
    const roundAccounts = candidates.length
      ? await conn.getMultipleAccountsInfo(candidates.map((c) => c.roundPda), "confirmed")
      : [];
    const claims: Array<{ round: number; amount: number; proof: string[]; root: string; claimed: boolean }> = [];
    const claimRecords: PublicKey[] = [];
    candidates.forEach(({ meta, entry, roundLe }, index) => {
      const onchain = roundAccounts[index];
      if (!onchain || !onchain.owner.equals(programId) || onchain.data.length < DIVIDEND_ROUND_OFF.bump + 1) return;
      const onchainRoot = Buffer.from(
        onchain.data.subarray(DIVIDEND_ROUND_OFF.root, DIVIDEND_ROUND_OFF.root + 32),
      ).toString("hex");
      if (
        onchainRoot !== meta.root ||
        onchain.data.readBigUInt64LE(DIVIDEND_ROUND_OFF.id) !== BigInt(meta.round)
      ) return;
      const [record] = PublicKey.findProgramAddressSync(
        [Buffer.from(SEED_DIVIDEND_CLAIM), roundLe, owner.toBuffer()],
        programId,
      );
      claimRecords.push(record);
      claims.push({ round: meta.round, amount: entry.amount, proof: entry.proof, root: meta.root, claimed: false });
    });
    for (let offset = 0; offset < claimRecords.length; offset += 100) {
      const accounts = await conn.getMultipleAccountsInfo(claimRecords.slice(offset, offset + 100), "confirmed");
      accounts.forEach((account, index) => {
        claims[offset + index].claimed = Boolean(account && account.data.length >= 57);
      });
    }
    return NextResponse.json(
      { ok: true, claims, ...(skipped ? { degraded: true, skippedRounds: skipped } : {}) },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e) {
    return NextResponse.json({ ok: false, claims: [], error: String(e) }, { status: 500 });
  }
}
