// One-off: pin public/logo.png to Arweave via Irys (Solana-paid), print permanent URL.
// Usage: node scripts/pin-logo-arweave.mjs <path-to-uploader-keypair.json>
// The uploader keypair lives OUTSIDE the repo (mainnet hot wallet, tiny SOL only).
import fs from 'fs';
import crypto from 'crypto';
import { NodeIrys } from '@irys/sdk/node';

// Route ALL fetch (web3.js RPC included) through the local proxy when set.
if (process.env.HTTPS_PROXY || process.env.HTTP_PROXY) {
  const { ProxyAgent, setGlobalDispatcher } = await import('undici');
  setGlobalDispatcher(new ProxyAgent(process.env.HTTPS_PROXY || process.env.HTTP_PROXY));
}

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
  config: { providerUrl: (process.env.SOLANA_RPC_MAINNET || process.env.RPC || '') },
});

const price = await irys.getPrice(bytes.length);
let balance = await irys.getLoadedBalance();
console.log('bytes=', bytes.length, 'sha256=', sha);
console.log('price_atomic=', price.toString(), 'loaded_atomic=', balance.toString());
if (balance.lt(price)) {
  // Manual fund transfer with HTTP polling (no websocket, no preflight):
  // Irys Solana node deposit address (SDK default).
  const { Connection, PublicKey, Keypair, SystemProgram, Transaction } = await import('@solana/web3.js');
  const conn = new Connection((process.env.SOLANA_RPC_MAINNET || process.env.RPC || ''), 'confirmed');
  const payer = Keypair.fromSecretKey(secret);
  // deposit address must come from the node's /info (it rotates; hardcoding loses funds)
  const info = await (await fetch('https://uploader.irys.xyz/info')).json();
  const DEPOSIT = new PublicKey(info.addresses.solana);
  const wallet = await conn.getBalance(payer.publicKey);
  const need = price.minus(balance);
  console.log('wallet_lamports=', wallet, 'need_atomic=', need.toString());
  if (wallet < Number(need.toString()) + 10000) {
    console.log('INSUFFICIENT. fund uploader then re-run. uploader=', irys.address);
    process.exit(2);
  }
  const bh = await conn.getLatestBlockhash('confirmed');
  const tx = new Transaction({ blockhash: bh.blockhash, lastValidBlockHeight: bh.lastValidBlockHeight, feePayer: payer.publicKey });
  tx.add(SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: DEPOSIT, lamports: Number(need.toString()) }));
  tx.sign(payer);
  const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: true, maxRetries: 5 });
  console.log('fund_tx=', sig);
  for (let i = 0; i < 40; i++) {
    const st = await conn.getSignatureStatuses([sig]);
    const s = st.value[0];
    if (s && (s.confirmationStatus === 'confirmed' || s.confirmationStatus === 'finalized')) break;
    await new Promise((r) => setTimeout(r, 3000));
  }
  for (let i = 0; i < 10; i++) {
    balance = await irys.getLoadedBalance();
    if (balance.gte(price)) break;
    await new Promise((r) => setTimeout(r, 5000));
  }
  console.log('loaded_after_fund=', balance.toString());
  if (balance.lt(price)) {
    console.log('fund not credited yet; re-run shortly');
    process.exit(2);
  }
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