import { Connection, Keypair, PublicKey, Transaction } from '@solana/web3.js';
import fs from 'fs';
const RPC = process.env.SOLANA_RPC_DEVNET || process.env.RPC || '';
const conn = new Connection(RPC, 'confirmed');
const dbcSdk = await import('@meteora-ag/dynamic-bonding-curve-sdk');
const anchor = await import('@coral-xyz/anchor');
const BN = anchor.BN;
const dbc = new dbcSdk.DynamicBondingCurveClient(conn, 'confirmed');
const admin = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync('D:/flpwe3/flp-curve-lab/keys/admin.json', 'utf8'))));
const mintKp = Keypair.generate();
const WSOL = new PublicKey('So11111111111111111111111111111111111111112');
const cfg = new PublicKey('DX6h7GhU6MZDALX34PgoAmPCnZeiqctEPk51Ca243Sjv');
let tx = await dbc.creator.createPoolWithFirstBuy({
  createPoolParam: { name: 'SimTest', symbol: 'SIM', uri: 'https://example.com/m.json', payer: admin.publicKey, poolCreator: admin.publicKey, config: cfg, baseMint: mintKp.publicKey },
  firstBuyParam: undefined,
});
tx.feePayer = admin.publicKey;
tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
tx.partialSign(mintKp);
const sim = await conn.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true });
console.log('ERR=', JSON.stringify(sim.value.err));
console.log('LOGS=', (sim.value.logs || []).slice(-12).join('\n'));