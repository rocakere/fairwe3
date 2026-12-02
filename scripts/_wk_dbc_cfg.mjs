import { Connection, PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { DynamicBondingCurveClient } from '@meteora-ag/dynamic-bonding-curve-sdk';

const RPC = process.env.SOLANA_RPC_DEVNET || process.env.RPC || '';
const conn = new Connection(RPC, 'confirmed');
const client = new DynamicBondingCurveClient(conn, 'confirmed');
const cfg = await client.state.getPoolConfig(new PublicKey('DX6h7GhU6MZDALX34PgoAmPCnZeiqctEPK51Ca243Sjv'));
const j = JSON.parse(JSON.stringify(cfg, (k, v) => (typeof v === 'bigint' ? v.toString() : v)));
const pick = {
  feeClaimer: j.feeClaimer, leftoverReceiver: j.leftoverReceiver, partner: j.partner,
  poolCreatorAuthority: j.poolCreatorAuthority,
  poolFees: j.poolFees,
  migrationFee: j.migrationFee, migrationFeeOption: j.migrationFeeOption,
  migrationOption: j.migrationOption,
  poolCreationFee: j.poolCreationFee,
  partnerLpPercentage: j.partnerLpPercentage, creatorLpPercentage: j.creatorLpPercentage,
  creatorTradingFeePercentage: j.creatorTradingFeePercentage,
  tokenUpdateAuthority: j.tokenUpdateAuthority,
  activationType: j.activationType, migrationQuoteThreshold: j.migrationQuoteThreshold,
};
console.log(JSON.stringify(pick, null, 2));
