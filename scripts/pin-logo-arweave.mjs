// One-off: pin public/logo.png to Arweave via Irys (Solana-paid), print permanent URL.
// Usage: node scripts/pin-logo-arweave.mjs <path-to-uploader-keypair.json>
// The uploader keypair lives OUTSIDE the repo (mainnet hot wallet, tiny SOL only).
import fs from 'fs';
import crypto from 'crypto';
import { NodeIrys } from '@irys/sdk/node';

const keyPath = process.argv[2];
if (!keyPath) {
  console.error('usage: node scripts/pin-logo-arweave.mjs <uploader-keypair.json>');
  process.exit(1);
}
const secret = Uint8Array.from(JSON.parse(fs.readFileSync(keyPath, 'utf8')));
const file = 'public/logo.png';
const bytes = fs.readFileSync(file);
const sha = crypto.createHash('sha256').update(bytes).digest('hex');

const irys = new NodeIrys({
  url: 'https://uploader.irys.xyz',
  token: 'solana',
  key: secret,
  config: { providerUrl: 'https://api.mainnet-beta.solana.com' },
});

const price = await irys.getPrice(bytes.length);
const balance = await irys.getLoadedBalance();
console.log('bytes=', bytes.length, 'sha256=', sha);
console.log('price_atomic=', price.toString(), 'loaded_atomic=', balance.toString());
if (balance.lt(price)) {
  const need = price.minus(balance);
  console.log('INSUFFICIENT. fund uploader then re-run. need_atomic=', need.toString());
  console.log('uploader=', irys.address);
  process.exit(2);
}

const receipt = await irys.upload(bytes, {
  tags: [{ name: 'Content-Type', value: 'image/png' }],
});
const url = `https://arweave.net/${receipt.id}`;
console.log('tx=', receipt.id);
console.log('PERMANENT_URL=', url);

// verify gateway serves the exact bytes
for (let i = 0; i < 10; i++) {
  try {
    const res = await fetch(url);
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      const got = crypto.createHash('sha256').update(buf).digest('hex');
      console.log('gateway content-type=', res.headers.get('content-type'), 'sha_match=', got === sha);
      if (got === sha) process.exit(0);
    }
  } catch {}
  await new Promise((r) => setTimeout(r, 15000));
}
console.log('gateway not yet propagated; re-check manually:', url);