import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { Keypair, Connection, PublicKey } from '@solana/web3.js';
import { Redis } from '@upstash/redis';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BACKUP = path.join(HERE, 'mint-pool.local.encrypted.json');
const AVAILABLE = 'fair:mint-pool:v1:available';
const ISSUED = 'fair:mint-pool:v1:issued';
const DRY = process.argv.includes('--dry-run');

if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('BLOB_READ_WRITE_TOKEN missing');
const redis = Redis.fromEnv();
const KEY = crypto.createHash('sha256').update(process.env.BLOB_READ_WRITE_TOKEN).digest();

function decrypt(payload) {
  const { ciphertext, iv } = JSON.parse(payload);
  const raw = Buffer.from(ciphertext, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', KEY, Buffer.from(iv, 'base64'));
  d.setAuthTag(raw.subarray(raw.length - 16));
  return Uint8Array.from(Buffer.concat([d.update(raw.subarray(0, -16)), d.final()]));
}
const pubkeyOf = (payload) => Keypair.fromSecretKey(decrypt(payload)).publicKey.toBase58();

const backup = JSON.parse(fs.readFileSync(BACKUP, 'utf8')).items ?? [];
const present = new Set((await redis.lrange(AVAILABLE, 0, -1)).map((p) => pubkeyOf(typeof p === 'string' ? p : JSON.stringify(p))));
const issued = new Set(await redis.smembers(ISSUED));

const missing = backup.filter((item) => {
  const pk = pubkeyOf(item);
  return !present.has(pk) && !issued.has(pk);
});
let final = missing;
if (process.argv.includes('--check-chain') && missing.length) {
  const rpc = process.env.SOLANA_RPC_MAINNET || process.env.SOLANA_RPC_DEVNET || process.env.SOLANA_RPC;
  if (!rpc) throw new Error('--check-chain needs SOLANA_RPC_* env');
  const conn = new Connection(rpc, 'confirmed');
  final = [];
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100);
    const infos = await conn.getMultipleAccountsInfo(chunk.map((it) => new PublicKey(pubkeyOf(it))));
    chunk.forEach((it, j) => { if (!infos[j]) final.push(it); });
  }
}
console.log(`backup=${backup.length} present=${present.size} issued=${issued.size} restore=${final.length}${DRY ? ' (dry-run)' : ''}`);
if (!DRY && final.length) {
  await redis.rpush(AVAILABLE, ...final);
  console.log(`Restored ${final.length} keys. New pool size = ${await redis.llen(AVAILABLE)}`);
}