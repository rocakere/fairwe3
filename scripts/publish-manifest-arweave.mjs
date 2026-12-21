// DEPRECATED upload route: Irys bundle stalled twice (2026-12-05). Prefer scripts/pin-file-arweave-l1.mjs
// (direct Arweave L1) for re-pinning public/anchor-manifest.json. Kept for reference / ANCHORS constants.
// Usage: node scripts/publish-manifest-arweave.mjs <path-to-uploader-keypair.json> [network]
// The uploader keypair lives OUTSIDE the repo (mainnet hot wallet, tiny SOL only).
// network defaults to devnet; re-run with `mainnet` + updated constants at mainnet launch.
import fs from 'fs';
import crypto from 'crypto';
import { NodeIrys } from '@irys/sdk/node';
import { PublicKey } from '@solana/web3.js';

if (process.env.HTTPS_PROXY || process.env.HTTP_PROXY) {
  const { ProxyAgent, setGlobalDispatcher } = await import('undici');
  setGlobalDispatcher(new ProxyAgent(process.env.HTTPS_PROXY || process.env.HTTP_PROXY));
}

const keyPath = process.argv[2];
const network = process.argv[3] || 'devnet';
if (!keyPath) {
  console.error('usage: node scripts/publish-manifest-arweave.mjs <uploader-keypair.json> [devnet|mainnet]');
  process.exit(1);
}
const secret = Uint8Array.from(JSON.parse(fs.readFileSync(keyPath, 'utf8')));

// ---- anchor constants (devnet, world-5 verified green 2026-12-07, SBPF v3 / --arch v3) ----
const ANCHORS = {
  devnet: {
    program_id: '481b8pBnm5wf3Zsku11LFW7SeSw5dnigE5oFYjMv69PY',
    mother_mint: '5nKKvSCyDpjKanz9RwpmCZxzo7rVez4x9MeD2yit9ZEd',
    config_pda: 'DCrcwig7pCZ4rfXjiZGkk13Z9b1X2Ke7TtuEZBkxG7nc',
    stats_pda: '5sWRLAoBSg8CmrtRCfV4ehXXSWvtiu8zDKJRrLALD4dX',
    executable_hash: '417cc63cf130cc1ce3d79063497642bda5cbdc9f394277ee8b1adaeff24b9afc',
    build_sha256: '232b6c2a80bd32cf5accff5691f3623075fdd357457598af676e221878cc9094',
    build_size_bytes: 542248,
    source_commit: '66eff0d',
    source_private_commit: '79a1d1f',
    // world-5 was deployed at slot 530381576 and then upgraded at the same ID to the
    // rent-live bytes (slot 530500968). verify_pda/verify_tx carry the on-chain record.
    verify_pda: '3XmTi8ve3GS6TC1GCSLNNUDQ6DVhM24m1hQ7PmAt2PKU',
    verify_tx: '5pUDyw9w5eci85ou8fGrJZEsEwgwis6A8XUET5FoAXpwzDhZ4zB6gJa41mEmKJ35GmYSt8pk1fQyYpMokiJ8BdMC',
    upgrade_tx: '2i28pLpE5g8oZftCyX7bSZqSNWoQyi8XUrFEwwzPrCVctdrWoJp9LAazjvrGvvbrrpxjVCNMyw2vP8p61X55y4MN',
    status: 'world-5-devnet-verified-rent-live',
  },
  // mainnet: fill at launch (program/mint/pdas/hash/commit/verify pda), then re-run this script.
  mainnet: null,
};
const a = ANCHORS[network];
if (!a) {
  console.error(`no anchor constants for network=${network}; fill ANCHORS.mainnet at launch first`);
  process.exit(1);
}

// self-check: PDAs must equal on-chain seeds derivation from program_id
const pid = new PublicKey(a.program_id);
const derivedConfig = PublicKey.findProgramAddressSync([Buffer.from('config')], pid)[0].toBase58();
const derivedStats = PublicKey.findProgramAddressSync([Buffer.from('stats')], pid)[0].toBase58();
if (derivedConfig !== a.config_pda || derivedStats !== a.stats_pda) {
  console.error('PDA derivation mismatch', { derivedConfig, derivedStats });
  process.exit(1);
}

const manifest = {
  schema: 'fair-out-of-band-anchor/v1',
  project: 'FAIR (flp-treasury) fair-launch protocol',
  domain: 'https://fairbackers.com',
  network,
  ...a,
  logo_arweave: 'https://arweave.net/LJNyhU963qib46UmeoPJ_qNZPZWB5RiPC6FJGbvwjeE',
  source_repo: 'https://github.com/rocakere/flp-treasury-public',
  site_repo: 'https://github.com/rocakere/flp-backers',
  published_at: new Date().toISOString(),
  usage: 'Before signing, compare the program ID shown in your wallet popup with program_id in this manifest. This file describes the world-5 devnet program (deployed slot 530381576). Reproducibility chain: lib.rs sha256 65d0f77c… is byte-identical in the public repo (79b4ba6) and the private repo (03285bc); solana-verify build under container solana-verifiable-build:4.2.0 produced build_sha256 43ff42ec… twice independently, and the on-chain executable hash equals executable_hash d548f4c8… (check with `solana-verify get-program-hash -u devnet 481b8pBnm5wf3Zsku11LFW7SeSw5dnigE5oFYjMv69PY`). verify_pda holds the on-chain verification record whose git url, commit 79b4ba6, --library-name flp_treasury and --arch v3 all match; verify_tx is the transaction that uploaded it. The public remote build worker only serves mainnet, so on devnet the build reproduction is proven by the two independent Docker builds above rather than by a worker signature. upgrade_tx records that no upgrade exists: world-5 is an initial deploy, not an upgrade. This document is anchored on Arweave and cannot be altered; if the website or DNS is ever compromised, this anchor remains the source of truth.',
};
const bytes = Buffer.from(JSON.stringify(manifest, null, 2) + '\n', 'utf8');
if (bytes.includes(0x0d)) throw new Error('manifest bytes contain CR; canonical manifest must be LF only');
const sha = crypto.createHash('sha256').update(bytes).digest('hex');

const irys = new NodeIrys({
  url: process.env.IRYS_URL || 'https://uploader.irys.xyz',
  token: 'solana',
  key: secret,
  config: { providerUrl: (process.env.SOLANA_RPC_MAINNET || process.env.RPC || '') },
});

const price = await irys.getPrice(bytes.length);
let balance = await irys.getLoadedBalance();
console.log('bytes=', bytes.length, 'sha256=', sha);
console.log('price_atomic=', price.toString(), 'loaded_atomic=', balance.toString());
if (balance.lt(price)) {
  const { Connection, PublicKey: PK, Keypair, SystemProgram, Transaction } = await import('@solana/web3.js');
  const conn = new Connection((process.env.SOLANA_RPC_MAINNET || process.env.RPC || ''), 'confirmed');
  const payer = Keypair.fromSecretKey(secret);
  // deposit address must come from the node's /info (it rotates; hardcoding loses funds)
  const info = await (await fetch('https://uploader.irys.xyz/info')).json();
  const DEPOSIT = new PK(info.addresses.solana);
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
    { name: 'Content-Type', value: 'application/json' },
    { name: 'App-Name', value: 'FAIR-Out-Of-Band-Anchor' },
    { name: 'Network', value: network },
    { name: 'Program-ID', value: a.program_id },
    { name: 'Schema', value: 'fair-out-of-band-anchor/v1' },
  ],
});
const url = `https://gateway.irys.xyz/${receipt.id}`;
console.log('tx=', receipt.id);
console.log('ANCHOR_URL=', url);
fs.writeFileSync('public/anchor-manifest.json', bytes);
console.log('local copy written: public/anchor-manifest.json');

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