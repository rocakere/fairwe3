import BN from 'bn.js';
import { Connection, PublicKey, Transaction } from '@solana/web3.js';
import {
  DynamicBondingCurveClient,
  SwapMode,
} from '@meteora-ag/dynamic-bonding-curve-sdk';
import { isRetiredPool } from '@/lib/retired-pools';

export type SwapDirection = 'buy' | 'sell';

export type QuoteResult = {
  outAmount: bigint;
  minOut: bigint;
  feeLamports: bigint;
};

const client = (connection: Connection) => new DynamicBondingCurveClient(connection, 'confirmed');

export async function quoteSwap(params: {
  connection: Connection;
  pool: string;
  dbcConfig: string;
  direction: SwapDirection;
  amountIn: bigint;
  slippageBps: number;
}): Promise<QuoteResult> {
  if (isRetiredPool(params.pool)) throw new Error('retired pool: FAIR official listing unavailable');
  const c = client(params.connection);
  const [st, cfg] = await Promise.all([
    c.state.getPool(new PublicKey(params.pool)),
    c.state.getPoolConfig(new PublicKey(params.dbcConfig)),
  ]);
  if (!st || !cfg) throw new Error('curve pool not found');
  if (params.amountIn <= 0n) return { outAmount: 0n, minOut: 0n, feeLamports: 0n };

  const q = c.pool.swapQuote2({
    virtualPool: st as never,
    config: cfg,
    swapBaseForQuote: params.direction === 'sell',
    hasReferral: false,
    eligibleForFirstSwapWithMinFee: false,
    currentPoint: new BN(Math.floor(Date.now() / 1000)),
    slippageBps: params.slippageBps,
    swapMode: SwapMode.ExactIn,
    amountIn: new BN(params.amountIn.toString()),
  } as never) as unknown as {
    outputAmount: { toString(): string };
    minimumAmountOut: { toString(): string };
    includedFeeInputAmount?: { toString(): string };
    tradingFee?: { toString(): string };
  };

  return {
    outAmount: BigInt(q.outputAmount.toString()),
    minOut: BigInt(q.minimumAmountOut.toString()),
    feeLamports: BigInt((q.includedFeeInputAmount ?? q.tradingFee ?? 0).toString()),
  };
}

export async function executeSwap(params: {
  connection: Connection;
  wallet: PublicKey;
  signTransaction: (tx: Transaction) => Promise<Transaction>;
  pool: string;
  direction: SwapDirection;
  amountIn: bigint;
  minOut: bigint;
}): Promise<string> {
  if (isRetiredPool(params.pool)) throw new Error('retired pool: FAIR official trading unavailable');
  const c = client(params.connection);
  const tx = await c.pool.swap2({
    owner: params.wallet,
    pool: new PublicKey(params.pool),
    swapBaseForQuote: params.direction === 'sell',
    referralTokenAccount: null,
    swapMode: SwapMode.ExactIn,
    amountIn: new BN(params.amountIn.toString()),
    minimumAmountOut: new BN(params.minOut.toString()),
  } as never);

  tx.feePayer = params.wallet;
  tx.recentBlockhash = (await params.connection.getLatestBlockhash('confirmed')).blockhash;
  const signed = await params.signTransaction(tx);
  const sig = await params.connection.sendRawTransaction(signed.serialize(), { maxRetries: 3 });
  await confirmByPolling(params.connection, sig);
  return sig;
}

async function confirmByPolling(connection: Connection, signature: string) {
  for (let i = 0; i < 90; i++) {
    const status = (await connection.getSignatureStatus(signature, { searchTransactionHistory: true }))?.value;
    if (status?.err) throw new Error(`swap failed: ${JSON.stringify(status.err)} sig=${signature}`);
    if (status && (status.confirmationStatus === 'confirmed' || status.confirmationStatus === 'finalized')) return;
    await new Promise((r) => setTimeout(r, 800));
  }
  throw new Error(`not confirmed in time: ${signature}`);
}
