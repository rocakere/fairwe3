// Direct Arweave L1 pin (no Irys): any file + content-type, sign with JWK, post, poll L1 mine + sha.
// Usage: node scripts/pin-file-arweave-l1.mjs <arweave-jwk.json> <file> <content-type>
// JWK lives OUTSIDE repo. Exit 0 = L1 mined + sha match; 2 = insufficient AR; 3 = not mined in 15 min.
import fs from 'fs';
import crypto from 'crypto';
import { createRequire } from 'module';
const req = createRequire('D:/flpwe3/flp-backers/package.json');
const Arweave = req('arweave');

if (process.env.HTTPS_PROXY || process.env.HTTP_PROXY) {
  const { ProxyAgent, setGlobalDispatcher } = await import('undici');
  setGlobalDispatcher(new ProxyAgent(process.env.HTTPS_PROXY || process.env.HTTP_PROXY));
}

const [jwkPath, file, contentType] = process.argv.slice(2);
if (!jwkPath || !file || !contentType) {
  console.error('usage: node scripts/pin-file-arweave-l1.mjs <arweave-jwk.json> <file> <content-type>');
  process.exit(1);
}
const ar = Arweave.init({ host: 'arweave.net', port: 443, protocol: 'https' });
const jwk = JSON.parse(fs.readFileSync(jwkPath, 'utf8'));
const addr = await ar.wallets.jwkToAddress(jwk);
const bytes = fs.readFileSync(file);
const sha = crypto.createHash('sha256').update(bytes).digest('hex');

const reward = await ar.transactions.getPrice(bytes.length);
const balance = await ar.wallets.getBalance(addr);
console.log('file=', file, 'bytes=', bytes.length, 'sha256=', sha);
console.log('address=', addr, 'balance_winston=', balance, 'reward_winston=', reward);
if (BigInt(balance) < BigInt(reward)) {
  const needAr = Number(BigInt(reward) - BigInt(balance)) / 1e12;
  console.log('INSUFFICIENT_AR. send >=', needAr, 'AR (recommend 0.01 for margin) to', addr);
  process.exit(2);
}

const tx = await ar.createTransaction({ data: bytes }, jwk);
tx.addTag('Content-Type', contentType);
tx.addTag('App-Name', 'FAIR-Pin-L1');
await ar.transactions.sign(tx, jwk);
const post = await ar.transactions.post(tx);
console.log('post_status=', post.status, 'tx=', tx.id);
const url = `https://arweave.net/${tx.id}`;
console.log('PERMANENT_URL=', url);

const deadline = Date.now() + 15 * 60 * 1000;
while (Date.now() < deadline) {
  try {
    const res = await fetch(url);
    if (res.ok) {
      const got = crypto.createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex');
      if (got === sha) { console.log('L1_MINEd=1 sha_match=1 url=', url); process.exit(0); }
      console.log('WARN: 200 but sha mismatch');
    }
  } catch {}
  await new Promise((r) => setTimeout(r, 10000));
}
console.log('L1_MINEd=0 within 15 min. re-check: curl -I', url);
process.exit(3);