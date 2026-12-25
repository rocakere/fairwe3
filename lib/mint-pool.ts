import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "crypto";
import { Keypair } from "@solana/web3.js";
import { Redis } from "@upstash/redis";

const PREFIX = "fair:mint-pool:v1";
const AVAILABLE = `${PREFIX}:available`;
const LEASES = `${PREFIX}:leases`;
const EXPIRY = `${PREFIX}:expiry`;
const ISSUED = `${PREFIX}:issued`;
const LEASE_SECONDS = 15 * 60;

function redis(): Redis {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    throw new Error("Upstash Redis 尚未配置");
  }
  return Redis.fromEnv();
}

function encryptionKeys(): { primary: Buffer; legacy: Buffer | null } {
  const dedicated = process.env.MINT_POOL_ENC_KEY;
  const legacySecret = process.env.BLOB_READ_WRITE_TOKEN;
  if (dedicated && dedicated.length >= 16) {
    return {
      primary: createHash("sha256").update(`mint-pool:v1:${dedicated}`).digest(),
      legacy: legacySecret ? createHash("sha256").update(legacySecret).digest() : null,
    };
  }
  if (!legacySecret) throw new Error("mint-pool encryption key is unavailable");
  return { primary: createHash("sha256").update(legacySecret).digest(), legacy: null };
}

export function encryptMintSecret(secret: Uint8Array): string {
  const { primary } = encryptionKeys();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", primary, iv);
  const encrypted = Buffer.concat([cipher.update(secret), cipher.final()]);
  return JSON.stringify({
    ciphertext: Buffer.concat([encrypted, cipher.getAuthTag()]).toString("base64"),
    iv: iv.toString("base64"),
  });
}

export function decryptMintSecret(payload: string): Uint8Array {
  const { primary, legacy } = encryptionKeys();
  const { ciphertext, iv } = JSON.parse(payload);
  const raw = Buffer.from(ciphertext, "base64");
  const keys = legacy && !legacy.equals(primary) ? [primary, legacy] : [primary];
  let last: Error | null = null;
  for (const key of keys) {
    try {
      const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
      decipher.setAuthTag(raw.subarray(raw.length - 16));
      return Uint8Array.from(Buffer.concat([decipher.update(raw.subarray(0, -16)), decipher.final()]));
    } catch (e) {
      last = e as Error;
    }
  }
  throw new Error(`mint 库存解密失败（密钥不匹配）：${last?.message ?? "unknown"}`);
}

export async function issueMintChallenge(wallet: string): Promise<{ nonce: string; message: string }> {
  const nonce = randomUUID();
  const message = `FAIR mint key lease\nWallet: ${wallet}\nNonce: ${nonce}\nExpires in 5 minutes`;
  await redis().set(`${PREFIX}:challenge:${wallet}`, nonce, { ex: 300 });
  return { nonce, message };
}

export async function consumeMintChallenge(wallet: string, nonce: string): Promise<boolean> {
  const key = `${PREFIX}:challenge:${wallet}`;
  const result = await redis().eval(
    `if redis.call('GET', KEYS[1]) == ARGV[1] then redis.call('DEL', KEYS[1]); return 1 else return 0 end`,
    [key],
    [nonce],
  );
  return Number(result) === 1;
}

async function rateLimit(key: string, limit: number, seconds: number): Promise<boolean> {
  const r = redis();
  const count = await r.incr(`${PREFIX}:rate:${key}`);
  if (count === 1) await r.expire(`${PREFIX}:rate:${key}`, seconds);
  return count <= limit;
}

export async function reserveMint(wallet: string, ip: string): Promise<{ leaseId: string; secret: number[] }> {
  if (!(await rateLimit(`ip:${ip}`, 8, 3600)) || !(await rateLimit(`wallet:${wallet}`, 3, 86400))) {
    throw new Error("领取过于频繁，请稍后重试");
  }
  const r = redis();
  const leaseId = randomUUID();
  const now = Math.floor(Date.now() / 1000);
  // Reclaim expired leases, then atomically move one inventory item into a new lease.
  const payload = await r.eval(
    `
    local expired = redis.call('ZRANGEBYSCORE', KEYS[2], '-inf', ARGV[2], 'LIMIT', 0, 50)
    for _, id in ipairs(expired) do
      local value = redis.call('HGET', KEYS[1], id)
      if value then redis.call('HDEL', KEYS[1], id) end -- downloaded secrets are never reissued
      redis.call('ZREM', KEYS[2], id)
    end
    local value = redis.call('LPOP', KEYS[3])
    if not value then return nil end
    redis.call('HSET', KEYS[1], ARGV[3], value)
    redis.call('ZADD', KEYS[2], ARGV[4], ARGV[3])
    return value
    `,
    [LEASES, EXPIRY, AVAILABLE],
    [String(now), String(now), leaseId, String(now + LEASE_SECONDS)],
  );
  if (!payload) throw new Error("fair 地址池补充中，请稍后重试");
  const raw = typeof payload === "string" ? payload : JSON.stringify(payload);
  const secret = Array.from(decryptMintSecret(raw));
  await r.sadd(ISSUED, Keypair.fromSecretKey(Uint8Array.from(secret)).publicKey.toBase58());
  return { leaseId, secret };
}

export async function finishMintLease(leaseId: string, action: "commit" | "release"): Promise<void> {
  void action;
  await redis().eval(
    `
    local value = redis.call('HGET', KEYS[1], ARGV[1])
    if value then redis.call('HDEL', KEYS[1], ARGV[1]); redis.call('ZREM', KEYS[2], ARGV[1]); return 1 end
    return 0
    `,
    [LEASES, EXPIRY],
    [leaseId],
  );
}

export async function appendMintSecrets(secrets: Uint8Array[]): Promise<number> {
  if (!secrets.length) return 0;
  await redis().rpush(AVAILABLE, ...secrets.map((s) => encryptMintSecret(s)));
  return secrets.length;
}

export async function mintPoolSize(): Promise<number> {
  return Number(await redis().llen(AVAILABLE));
}

export async function withMintRefillLock<T>(fn: () => Promise<T>): Promise<T | null> {
  const r = redis();
  const key = `${PREFIX}:refill-lock`;
  const token = randomUUID();
  const acquired = await r.set(key, token, { nx: true, ex: 3600 });
  if (!acquired) return null;
  try {
    return await fn();
  } finally {
    await r.eval(`if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end`, [key], [token]);
  }
}
