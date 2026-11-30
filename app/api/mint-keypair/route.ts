import { NextResponse, connection } from 'next/server';
import crypto from 'crypto';
import { get, put } from '@vercel/blob';

/**
 * Hands out ONE pre-ground vanity mint keypair (base58 pubkey ends with "fair") per launch.
 * Pool = Vercel Blob mint-pool.json, maintained by scripts/grind-mint-pool.mjs (Rust grinder
 * + refill service). devnet & mainnet share the same pool. The blob store is public-only,
 * so the pool is stored AES-256-GCM encrypted; key = sha256(BLOB_READ_WRITE_TOKEN), a secret
 * this route already holds. Empty pool => 503 so the UI never falls back to a random mint.
 */
const PATHNAME = 'mint-pool.json';

function key() {
  return crypto.createHash('sha256').update(process.env.BLOB_READ_WRITE_TOKEN || '').digest();
}
function dec(text: string) {
  const j = JSON.parse(text);
  const d = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(j.iv, 'base64'));
  d.setAuthTag(Buffer.from(j.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(j.ct, 'base64')), d.final()]).toString('utf8'));
}
function enc(obj: unknown) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
}

export async function GET() {
  await connection();
  try {
    let keys: Array<{ secret: number[]; pub: string }> = [];
    try {
      const r = await get(PATHNAME, { access: 'public', useCache: false });
      if (r) {
        const j = dec(await new Response(r.stream).text());
        keys = Array.isArray(j.keys) ? j.keys : [];
      }
    } catch {
      keys = [];
    }
    if (!keys.length) {
      return NextResponse.json({ ok: false, error: 'fair 地址池补充中，请稍后重试' }, { status: 503 });
    }
    const [first, ...rest] = keys;
    await put(PATHNAME, enc({ keys: rest }), {
      access: 'public', addRandomSuffix: false, allowOverwrite: true,
    });
    return NextResponse.json({ ok: true, secret: first.secret, publicKey: first.pub, remaining: rest.length });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}