/**
 * fair-suffix mint pool maintainer (devnet & mainnet share ONE pool).
 *
 *   node scripts/grind-mint-pool.mjs --target 12          # top up once
 *   node scripts/grind-mint-pool.mjs --target 12 --watch  # keep topping up (systemd)
 *
 * Pool lives in Vercel Blob (PRIVATE) at mint-pool.json: { keys: [{ secret:[64], pub }] }.
 * The Rust grinder (scripts/mint-grinder) produces keypairs whose base58 pubkey ends
 * with "fair"; this script merges them into the blob. The website API pops one per launch.
 * No contract change: the mint keypair is chosen off-chain before launch.
 *
 * Env: BLOB_READ_WRITE_TOKEN (or read from flp-curve-lab/.env), PROXY, GRINDER_BIN.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { ProxyAgent, setGlobalDispatcher } from 'undici';
import { get, put } from '@vercel/blob';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const TARGET = Number(flag('--target', 12));
const WATCH = args.includes('--watch');
const BIN = flag('--bin', process.env.GRINDER_BIN || path.join(HERE, 'mint-grinder', 'target', 'release', 'mint-grinder'));
const PATHNAME = 'mint-pool.json';

if (process.env.PROXY) setGlobalDispatcher(new ProxyAgent(process.env.PROXY));

function token() {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN;
  for (const p of ['/mnt/d/flpwe3/flp-curve-lab/.env', 'D:\\flpwe3\\flp-curve-lab\\.env']) {
    try {
      const m = fs.readFileSync(p, 'utf8').match(/^BLOB_READ_WRITE_TOKEN=(.+)$/m);
      if (m) return m[1].trim();
    } catch { /* keep looking */ }
  }
  throw new Error('BLOB_READ_WRITE_TOKEN missing');
}
process.env.BLOB_READ_WRITE_TOKEN = token();

// The Blob store is public-only, so the pool (which contains mint secrets) is stored
// ENCRYPTED (AES-256-GCM). Key = sha256(BLOB_READ_WRITE_TOKEN) — a secret both this
// maintainer and the website API already hold; the public blob only ever sees ciphertext.
const KEY = crypto.createHash('sha256').update(process.env.BLOB_READ_WRITE_TOKEN).digest();
function enc(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
}
function dec(text) {
  const j = JSON.parse(text);
  const d = crypto.createDecipheriv('aes-256-gcm', KEY, Buffer.from(j.iv, 'base64'));
  d.setAuthTag(Buffer.from(j.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(j.ct, 'base64')), d.final()]).toString('utf8'));
}

async function readPool() {
  try {
    const r = await get(PATHNAME, { access: 'public', useCache: false });
    if (!r) return [];
    const text = await new Response(r.stream).text();
    const j = dec(text);
    return Array.isArray(j.keys) ? j.keys : [];
  } catch {
    return [];
  }
}

function grind(count) {
  return new Promise((resolve, reject) => {
    const extra = process.env.GRINDER_THREADS ? ['--threads', process.env.GRINDER_THREADS] : [];
    const child = spawn(BIN, ['--count', String(count), ...extra], { stdio: ['ignore', 'pipe', 'inherit'] });
    let buf = '';
    const out = [];
    child.stdout.on('data', (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line) out.push(JSON.parse(line));
      }
    });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error('grinder exit ' + code))));
  });
}

async function topUp() {
  let keys = await readPool();
  const deficit = TARGET - keys.length;
  console.log(new Date().toISOString(), 'pool', keys.length, 'target', TARGET, 'deficit', deficit);
  if (deficit <= 0) return keys;
  // grind in batches and persist after each, so a crash/restart never loses progress
  const BATCH = Number(flag('--batch', 25));
  while (keys.length < TARGET) {
    const n = Math.min(BATCH, TARGET - keys.length);
    const t0 = Date.now();
    const fresh = await grind(n);
    const seen = new Set(keys.map((k) => k.pub));
    keys = keys.concat(fresh.filter((k) => !seen.has(k.pub)));
    await put(PATHNAME, enc({ keys }), {
      access: 'public', addRandomSuffix: false, allowOverwrite: true,
    });
    fs.writeFileSync(path.join(HERE, 'mint-pool.local.json'), JSON.stringify({ keys }, null, 2));
    console.log(new Date().toISOString(), 'batch', fresh.length, 'in', Math.round((Date.now() - t0) / 1000) + 's', '-> pool', keys.length, '/', TARGET);
  }
  return keys;
}

await topUp();
if (WATCH) {
  setInterval(() => { topUp().catch((e) => console.error('topUp error', e.message)); }, 60000);
}