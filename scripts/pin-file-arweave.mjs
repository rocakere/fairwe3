// Generic Arweave pin via Irys (Solana-paid): any file + content-type, with Arweave L1 landing poll.
// Usage: node scripts/pin-file-arweave.mjs <uploader-keypair.json> <file> <content-type>
// RPC comes ONLY from env (SOLANA_RPC_MAINNET || RPC); never hardcode. Uploader keypair lives outside repo.
// Exit codes: 0 = L1 landed + sha match; 2 = insufficient funds; 3 = uploaded but NOT landed within 30 min
//             (do NOT use the printed uri for mainnet until arweave.net returns 200).
import fs from 'fs';
import crypto from 'crypto';
import { NodeIrys } from '@irys/sdk/node';

if (process.env.HTTPS_PROXY || process.env.HTTP_PROXY) {
  const { ProxyAgent, setGlobalDispatcher } = await import('undici');
  setGlobalDispatcher(new ProxyAgent(process.env.HTTPS_PROXY || process.env.HTTP_PROXY));
}

const [keyPath, file, contentType] = process.argv.slice(2);
if (!keyPath || !file || !contentType) {
  console.error('usage: node scripts/pin-file-arweave.mjs <uploader-keypair.json> <file> <content-type>');
  process.exit(1);
}
const rpc = process.env.SOLANA_RPC_MAINNET || process.env.RPC || '';
if (!rpc) {
  console.error('missing env SOLANA_RPC_MAINNET or RPC (read from your .env; not hardcoded here)');
  process.exit(1);
}
const secret = Uint8Array.from(JSON.parse(fs.readFileSync(keyPath, 'utf8')));
const bytes = fs.readFileSync(file);
const sha = crypto.createHash('sha256').update(bytes).digest('hex');

const irys = new NodeIrys({
  url: 'https://uploader.irys.xyz',
  token: 'solana',
  key: secret,
  config: { providerUrl: rpc },
});

const price = await irys.getPrice(bytes.length);
let balance = await irys.getLoadedBalance();
console.log('file=', file, 'bytes=', bytes.length, 'sha256=', sha);
console.log('price_atomic=', price.toString(), 'loaded_atomic=', balance.toString());
if (balance.lt(price)) {
  const { Connection, PublicKey, Keypair, SystemProgram, Transaction } = await import('@solana/web3.js');
  const conn = new Connection(rpc, 'confirmed');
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
  tags: [
    { name: 'Content-Type', value: contentType },
    { name: 'App-Name', value: 'FAIR-Pin' },
  ],
});
const id = receipt.id;
const l1Url = `https://arweave.net/${id}`;
const gwUrl = `https://gateway.irys.xyz/${id}`;
console.log('tx=', id);
console.log('PERMANENT_URL=', l1Url);
console.log('GATEWAY_URL=', gwUrl);

// gateway must serve the exact bytes first
let gwOk = false;
for (let i = 0; i < 10; i++) {
  try {
    const res = await fetch(gwUrl);
    if (res.ok) {
      const got = crypto.createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex');
      console.log('gateway content-type=', res.headers.get('content-type'), 'sha_match=', got === sha);
      if (got === sha) { gwOk = true; break; }
    }
  } catch {}
  await new Promise((r) => setTimeout(r, 10000));
}
if (!gwOk) console.log('WARN: gateway sha not verified yet');

// L1 landing poll: arweave.net 200 + sha match, up to 30 min; also report deadlineHeight progress
const deadline = Date.now() + 30 * 60 * 1000;
let lastReport = 0;
while (Date.now() < deadline) {
  try {
    const res = await fetch(l1Url);
    if (res.ok) {
      const got = crypto.createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex');
      if (got === sha) {
        console.log('L1_LANDED=1 sha_match=1 url=', l1Url);
        process.exit(0);
      }
      console.log('WARN: arweave.net 200 but sha mismatch');
    }
  } catch {}
  if (Date.now() - lastReport > 60000) {
    lastReport = Date.now();
    try {
      const t = await (await fetch(`https://gateway.irys.xyz/tx/${id}`)).json();
      const dh = t?.receipt?.deadlineHeight ?? t?.deadlineHeight ?? '0';
      console.log(`polling L1... deadlineHeight=${dh} elapsed=${Math.round((Date.now() - (deadline - 30 * 60 * 1000)) / 1000)}s`);
    } catch { console.log('polling L1... (status fetch failed)'); }
  }
  await new Promise((r) => setTimeout(r, 15000));
}
console.log('L1_LANDED=0 within 30 min. STILL IN IRYS BUNDLE — do NOT use this uri for mainnet.');
console.log('re-check later: curl -I', l1Url);
process.exit(3);