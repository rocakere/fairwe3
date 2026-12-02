import { Connection, PublicKey, Keypair, SystemProgram, Transaction, sendAndConfirmTransaction, LAMPORTS_PER_SOL } from '@solana/web3.js';
import fs from 'node:fs';

const RPC = process.env.SOLANA_RPC_DEVNET || process.env.RPC || '';
const conn = new Connection(RPC, 'confirmed');
const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync('D:/flpwe3/flp-curve-lab/keys/admin.json', 'utf8'))));

// 目标：一个有数据的程序账户（我们自己的 stats PDA，owner = flp program）
const dest = new PublicKey('zbcddt9CA8kttu7ZDaRDaicTDh568ivGzRrJT3YYThh');
const info = await conn.getAccountInfo(dest);
console.log('dest exists', !!info, 'owner', info?.owner.toBase58(), 'dataLen', info?.data.length, 'lamports', info?.lamports);

const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: dest, lamports: 1000 }));
try {
  const sig = await sendAndConfirmTransaction(conn, tx, [payer], { commitment: 'confirmed' });
  console.log('TRANSFER OK', sig);
  const after = await conn.getAccountInfo(dest);
  console.log('after lamports', after?.lamports, 'delta', after.lamports - info.lamports);
} catch (e) {
  console.log('TRANSFER FAILED', e.message);
  console.log(JSON.stringify(e.logs ?? [], null, 1));
}
