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
  onSent?: (sig: string) => void;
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

  // A wallet can leave the request unanswered forever (blocked dApp screen, closed popup,
  // extension reload). Without a deadline the panel would spin on "working" with nothing sent.
  const signed = await withTimeout(
    params.signTransaction(tx),
    SIGN_TIMEOUT_MS,
    '钱包没有在 3 分钟内返回签名，交易未发送、未扣款 / wallet returned no signature, nothing was sent',
  );
  const sig = await params.connection.sendRawTransaction(signed.serialize(), { maxRetries: 3 });
  params.onSent?.(sig);
  await confirmByPolling(params.connection, sig);
  return sig;
}

const SIGN_TIMEOUT_MS = 180_000;

function withTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(message)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

async function confirmByPolling(connection: Connection, signature: string) {
  for (let i = 0; i < 90; i++) {
    const status = (await connection.getSignatureStatus(signature, { searchTransactionHistory: true }))?.value;
    if (status?.err) throw new Error(`swap failed: ${JSON.stringify(status.err)} sig=${signature}`);
    if (status && (status.confirmationStatus === 'confirmed' || status.confirmationStatus === 'finalized')) return;
    // Some RPC proxies report a null status for a transaction that did land. Fall back to
    // reading the transaction itself so a successful swap is never reported as a failure.
    if (!status && i >= 4 && i % 3 === 0) {
      const tx = await connection
        .getTransaction(signature, { commitment: 'confirmed', maxSupportedTransactionVersion: 0 })
        .catch(() => null);
      if (tx) {
        if (tx.meta?.err) throw new Error(`swap failed: ${JSON.stringify(tx.meta.err)} sig=${signature}`);
        return;
      }
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  throw new Error(`已发送但未在 75 秒内确认：${signature} / sent but not confirmed in time`);
}
