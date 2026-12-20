import { NextResponse } from "next/server";
import { Keypair, PublicKey } from "@solana/web3.js";
import nacl from "tweetnacl";
import {
  consumeMintChallenge,
  finishMintLease,
  issueMintChallenge,
  mintPoolSize,
  reserveMint,
} from "@/lib/mint-pool";
import { publicIssuanceBlocked } from "@/lib/issuance-gate";


function ipOf(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export async function GET(req: Request) {
  const gate = publicIssuanceBlocked();
  if (gate) return gate;
  try {
    const wallet = new URL(req.url).searchParams.get("wallet") ?? "";
    new PublicKey(wallet);
    return NextResponse.json(await issueMintChallenge(wallet), {
      headers: { "cache-control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "无效钱包地址" }, { status: 400 });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action?: "reserve" | "commit" | "release";
      wallet?: string;
      nonce?: string;
      signature?: string;
      leaseId?: string;
    };
    if (body.action === "commit" || body.action === "release") {
      if (!body.leaseId) return NextResponse.json({ error: "缺少 leaseId" }, { status: 400 });
      await finishMintLease(body.leaseId, body.action);
      return NextResponse.json({ ok: true });
    }
    const gate = publicIssuanceBlocked();
    if (gate) return gate;
    if (!body.wallet || !body.nonce || !body.signature) {
      return NextResponse.json({ error: "签名租约参数不完整" }, { status: 400 });
    }
    const wallet = new PublicKey(body.wallet);
    const message = `FAIR mint key lease\nWallet: ${body.wallet}\nNonce: ${body.nonce}\nExpires in 5 minutes`;
    const valid = nacl.sign.detached.verify(
      new TextEncoder().encode(message),
      Buffer.from(body.signature, "base64"),
      wallet.toBytes(),
    );
    if (!valid || !(await consumeMintChallenge(body.wallet, body.nonce))) {
      return NextResponse.json({ error: "签名无效或挑战已过期" }, { status: 401 });
    }
    const lease = await reserveMint(body.wallet, ipOf(req));
    const mint = Keypair.fromSecretKey(Uint8Array.from(lease.secret)).publicKey.toBase58();
    return NextResponse.json(
      { publicKey: mint, ...lease, remaining: await mintPoolSize() },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 503 });
  }
}
