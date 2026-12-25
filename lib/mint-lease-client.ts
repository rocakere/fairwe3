import { PublicKey } from "@solana/web3.js";

export type MintLease = { secret: number[]; leaseId: string; mint?: string };

export async function reserveMintLease(
  wallet: PublicKey,
  signMessage: (message: Uint8Array) => Promise<Uint8Array>,
): Promise<MintLease> {
  const challengeResponse = await fetch(`/api/mint-keypair?wallet=${wallet.toBase58()}`, { cache: "no-store" });
  const challenge = (await challengeResponse.json()) as { nonce?: string; message?: string; error?: string };
  if (!challengeResponse.ok || !challenge.nonce || !challenge.message) {
    throw new Error(challenge.error || "无法创建 mint 租约挑战");
  }
  const signature = await signMessage(new TextEncoder().encode(challenge.message));
  const response = await fetch("/api/mint-keypair", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      action: "reserve",
      wallet: wallet.toBase58(),
      nonce: challenge.nonce,
      signature: Buffer.from(signature).toString("base64"),
    }),
  });
  const result = (await response.json()) as MintLease & { publicKey?: string; error?: string };
  if (!response.ok || !result.secret || !result.leaseId || !result.publicKey?.endsWith("fair")) {
    throw new Error(result.error || "fair 地址池补充中，请稍后重试");
  }
  return { secret: result.secret, leaseId: result.leaseId, mint: result.publicKey };
}

export async function finishMintLease(leaseId: string, action: "commit" | "release"): Promise<void> {
  await fetch("/api/mint-keypair", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, leaseId }),
  }).catch(() => undefined);
}

const STORE_KEY = "fair.mint-lease.v1";
const LEASE_MS = 15 * 60 * 1000;

export type StoredLease = { wallet: string; lease: MintLease; mint: string; expiresAt: number };

export function saveLease(wallet: string, lease: MintLease, mint?: string): void {
  if (typeof window === "undefined") return;
  try {
    const entry: StoredLease = {
      wallet,
      lease,
      mint: mint ?? "",
      expiresAt: Date.now() + LEASE_MS,
    };
    window.sessionStorage.setItem(STORE_KEY, JSON.stringify(entry));
  } catch {
  }
}

export function loadLease(wallet: string): StoredLease | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const entry = JSON.parse(raw) as StoredLease;
    if (entry.wallet !== wallet || !entry.lease?.leaseId || !Array.isArray(entry.lease.secret) || entry.expiresAt < Date.now()) {
      window.sessionStorage.removeItem(STORE_KEY);
      return null;
    }
    return entry;
  } catch {
    return null;
  }
}

export function clearLease(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORE_KEY);
  } catch {
    /* ignore */
  }
}
