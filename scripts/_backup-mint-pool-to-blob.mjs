import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { put, get, list } from '@vercel/blob';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, 'mint-pool.local.encrypted.json');
const OUT = process.argv[2] || 'mint-pool-backup-20261216.json';
const TOKEN = process.env.BLOB_READ_WRITE_TOKEN;
if (!TOKEN) { console.error('BLOB_READ_WRITE_TOKEN missing'); process.exit(2); }

const buf = fs.readFileSync(SRC);
const sha = crypto.createHash('sha256').update(buf).digest('hex');
const parsed = JSON.parse(buf.toString('utf8'));
const count = (parsed.items ?? []).length;

const up = await put(OUT, buf, {
  access: 'public',
  token: TOKEN,
  addRandomSuffix: false,
  allowOverwrite: true,
  contentType: 'application/json',
});
console.log(`uploaded pathname=${up.pathname} url=${up.url} bytes=${buf.length} items=${count}`);

const got = await get(OUT, { access: 'public', useCache: false });
const back = Buffer.from(await new Response(got.stream).arrayBuffer());
const shaBack = crypto.createHash('sha256').update(back).digest('hex');
console.log(`sha256 local=${sha}`);
console.log(`sha256 blob =${shaBack}`);
console.log(sha === shaBack && back.length === buf.length ? 'PASS  回读 sha256 与字节数一致' : 'FAIL  回读不一致');

let found = 0;
const page = await list({ token: TOKEN, prefix: 'mint-pool', limit: 100 });
for (const b of page.blobs) { console.log(`  blob ${b.pathname} size=${b.size} uploadedAt=${b.uploadedAt}`); if (b.pathname === OUT) found++; }
process.exit(sha === shaBack && back.length === buf.length && found === 1 ? 0 : 1);