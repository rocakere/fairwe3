// Verify the remote (Blob) mint pool: count, suffix, uniqueness, keypair integrity.
import fs from 'fs';
import crypto from 'crypto';
import { ProxyAgent, setGlobalDispatcher } from 'undici';
import { get } from '@vercel/blob';

const envPath = 'D:/flpwe3/flp-treasury/keeper/mint-grinder.env';
const envText = fs.readFileSync(envPath, 'utf8');
const TOKEN = envText.match(/^BLOB_READ_WRITE_TOKEN=(.+)$/m)[1].trim();
const PROXY = (envText.match(/^PROXY=(.+)$/m) || [])[1];
if (PROXY) setGlobalDispatcher(new ProxyAgent(PROXY.trim()));
process.env.BLOB_READ_WRITE_TOKEN = TOKEN;

const KEY = crypto.createHash('sha256').update(TOKEN).digest();
function dec(text) {
  const j = JSON.parse(text);
  const d = crypto.createDecipheriv('aes-256-gcm', KEY, Buffer.from(j.iv, 'base64'));
  d.setAuthTag(Buffer.from(j.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(j.ct, 'base64')), d.final()]).toString('utf8'));
}

const r = await get('mint-pool.json', { access: 'public', useCache: false });
const text = await new Response(r.stream).text();
const keys = dec(text).keys;
console.log('remote pool entries:', keys.length);
console.log('ciphertext bytes  :', text.length);
const badSuffix = keys.filter((k) => !k.pub.endsWith('fair')).length;
const uniq = new Set(keys.map((k) => k.pub)).size;
console.log('not-fair suffix   :', badSuffix);
console.log('unique pubkeys    :', uniq);

// integrity: re-derive pubkey from each secret (sample 30 spread across the pool)
const nacl = (await import('tweetnacl')).default ?? (await import('tweetnacl'));
const bs58mod = await import('bs58');
const bs58 = bs58mod.default ?? bs58mod;
const idx = [0, 1, 2, 100, 250, 300, 500, 700, 777, 900, 998, 999].filter((i) => i < keys.length);
let ok = 0, fail = 0;
for (const i of idx) {
  const k = keys[i];
  try {
    const derived = bs58.encode(nacl.sign.keyPair.fromSecretKey(Uint8Array.from(k.secret)).publicKey);
    if (derived === k.pub) ok++; else { fail++; console.log('MISMATCH idx', i, derived, k.pub); }
  } catch (e) { fail++; console.log('BAD key idx', i, e.message); }
}
console.log('integrity sample  :', ok, 'ok /', fail, 'fail');
console.log('first pub         :', keys[0]?.pub);
console.log('last pub          :', keys[keys.length - 1]?.pub);
