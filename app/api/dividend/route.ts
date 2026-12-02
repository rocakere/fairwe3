import { NextRequest, NextResponse, connection } from "next/server";
import { list } from "@vercel/blob";
import { Connection, PublicKey } from "@solana/web3.js";
import { getNetwork, isNetworkId, rpcEndpointFor } from "@/lib/networks";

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

export async function GET(req: NextRequest) {
  await connection();
  const wallet = req.nextUrl.searchParams.get("wallet") ?? "";
  const netParam = req.nextUrl.searchParams.get("net") ?? "devnet";
  const netId = isNetworkId(netParam) ? netParam : "devnet";
  const network = getNetwork(netId);
  try {
    const owner = new PublicKey(wallet);
    const programId = new PublicKey(network.programId);
    const urls = await roundUrls();
    const files = (await Promise.all(urls.map(async (url) => {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error(`round download failed: ${response.status}`);
      return (await response.json()) as RoundFile;
    }))).sort((a, b) => b.round - a.round);
    const claims: Array<{ round: number; amount: number; proof: string[]; root: string; claimed: boolean }> = [];
    const claimRecords: PublicKey[] = [];
    for (const meta of files) {
      if (meta.programId !== network.programId) continue;
      const entry = meta.claims?.[wallet];
      if (!entry || !Number.isSafeInteger(entry.amount) || entry.amount <= 0) continue;
      const roundLe = Buffer.alloc(8);
      roundLe.writeBigUInt64LE(BigInt(meta.round));
      const [record] = PublicKey.findProgramAddressSync(
        [Buffer.from("claim"), roundLe, owner.toBuffer()],
        programId,
      );
      claimRecords.push(record);
      claims.push({ round: meta.round, amount: entry.amount, proof: entry.proof, root: meta.root, claimed: false });
    }
    const conn = new Connection(rpcEndpointFor(network), "confirmed");
    for (let offset = 0; offset < claimRecords.length; offset += 100) {
      const accounts = await conn.getMultipleAccountsInfo(claimRecords.slice(offset, offset + 100), "confirmed");
      accounts.forEach((account, index) => {
        claims[offset + index].claimed = Boolean(account && account.data.length >= 56);
      });
    }
    return NextResponse.json({ ok: true, claims }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, claims: [], error: String(e) }, { status: 500 });
  }
}
