/** One-time, non-destructive migration from the legacy encrypted Blob pool to Redis. */
import crypto from 'crypto';
import { get } from '@vercel/blob';
import { Redis } from '@upstash/redis';

if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('BLOB_READ_WRITE_TOKEN missing');
const redis = Redis.fromEnv();
const key = crypto.createHash('sha256').update(process.env.BLOB_READ_WRITE_TOKEN).digest();
const legacy = await get('mint-pool.json', { access: 'public', useCache: false });
if (!legacy) throw new Error('legacy mint-pool.json not found');
const packed = JSON.parse(await new Response(legacy.stream).text());
const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(packed.iv, 'base64'));
decipher.setAuthTag(Buffer.from(packed.tag, 'base64'));
const { keys } = JSON.parse(Buffer.concat([
  decipher.update(Buffer.from(packed.ct, 'base64')),
  decipher.final(),
]).toString('utf8'));
if (!Array.isArray(keys) || !keys.length) throw new Error('legacy pool is empty');
if (await redis.get('fair:mint-pool:v1:migration-done')) throw new Error('migration already completed; refusing duplicate import');
const lock = 'fair:mint-pool:v1:migration-lock';
const acquired = await redis.set(lock, process.pid, { nx: true, ex: 600 });
if (!acquired) throw new Error('another migration is running');
try {
  const encrypted = keys.map(({ secret }) => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const raw = Buffer.concat([cipher.update(Uint8Array.from(secret)), cipher.final()]);
    return JSON.stringify({ ciphertext: Buffer.concat([raw, cipher.getAuthTag()]).toString('base64'), iv: iv.toString('base64') });
  });
  await redis.rpush('fair:mint-pool:v1:available', ...encrypted);
  await redis.set('fair:mint-pool:v1:migration-done', String(encrypted.length));
  console.log(`Migrated ${encrypted.length} mint keys. Legacy Blob was intentionally left unchanged.`);
} finally {
  await redis.del(lock);
}
