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

// ---- anchor constants (devnet, B-1 batch verified green 2026-12-04, SBPF v3 / --arch v3) ----
const ANCHORS = {
  devnet: {
    program_id: 'CcCALrx4pQTRBLAjssUXYrDV65qiyU7kZFLyJm7HGkdC',
    mother_mint: '4ynTn4fRqUvi6b3ZQTmToQfWGSXhNUoWmsjrheHKdcz7',
    config_pda: 'B2odaJdum7Nx9P4myUKykeXzegtzZxwFvuhG8krN91N2',
    stats_pda: '3NH4AGNRYFFM2gXifrujSRU51Sm9NywPDMqwJCGRrLja',
    executable_hash: '849ab51e682abe5f264d125d79543fb7d6f85522e34b325a87f75983e2132d67',
    build_sha256: '7A58B2BA73DF183124E81CED72831CC1B178F2D1659748066A371E884DAA366E',
    source_commit: 'c960554',
    verify_pda: '1k1uxK5yG7cRFPCstJyxyX7oBJqVZ99Gb6SUpamujtD',
    upgrade_tx: '5i8sg1CiSdZEhAkmwPBQ7BSZKrEd6X8r1d3FXCrswo7spCrV7L6pvoGP7PGMPvyNRodwfJYEx7ne4StLwK1ygfjJ',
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
  usage: 'Before signing, compare the program ID shown in your wallet popup with program_id in this manifest. This document is anchored directly on Arweave L1 (mined, permanent) and cannot be altered; if the website or DNS is ever compromised, this anchor remains the source of truth.',
};
const bytes = Buffer.from(JSON.stringify(manifest, null, 2) + '\n', 'utf8');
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