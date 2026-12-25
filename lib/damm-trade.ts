import BN from 'bn.js';
import { Connection, PublicKey, Transaction, type TransactionInstruction } from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  getMint,
  createCloseAccountInstruction,
} from '@solana/spl-token';
import { CpAmm } from '@meteora-ag/cp-amm-sdk';
import type { QuoteResult, SwapDirection } from '@/lib/trade';

const WSOL = new PublicKey('So11111111111111111111111111111111111111112');


async function poolContext(connection: Connection, pool: string) {
  const cp = new CpAmm(connection);
  const st = await cp.fetchPoolState(new PublicKey(pool));
  const wsolIsB = st.tokenBMint.equals(WSOL);
  const tokenMint = wsolIsB ? st.tokenAMint : st.tokenBMint;
  const tokenFlag = wsolIsB ? st.tokenAFlag : st.tokenBFlag;
  const tokenProgram = tokenFlag === 1 ? TOKEN_2022_PROGRAM_ID : TOKEN_PROGRAM_ID;
  let tokenDecimals = 6;
  try {
    tokenDecimals = (await getMint(connection, tokenMint, 'confirmed', tokenProgram)).decimals;
  } catch {
  }
  return { st, wsolIsB, tokenMint, tokenProgram, tokenDecimals };
}

export async function quoteDammSwap(params: {
  connection: Connection;
  pool: string;
  direction: SwapDirection;
  amountIn: bigint;
  slippageBps: number;
}): Promise<QuoteResult> {
  if (params.amountIn <= 0n) return { outAmount: 0n, minOut: 0n, feeLamports: 0n };
  const { st, wsolIsB, tokenDecimals } = await poolContext(params.connection, params.pool);
  const cp = new CpAmm(params.connection);

  const buy = params.direction === 'buy';
  const q = cp.getQuote({
    inAmount: new BN(params.amountIn.toString()),
    inputTokenMint: buy ? WSOL : st.tokenAMint.equals(WSOL) ? st.tokenBMint : st.tokenAMint,
    slippage: params.slippageBps,
    poolState: st,
    currentTime: Math.floor(Date.now() / 1000),
    currentSlot: 0,
    tokenADecimal: wsolIsB ? tokenDecimals : 9,
    tokenBDecimal: wsolIsB ? 9 : tokenDecimals,
  } as never);

  return {
    outAmount: BigInt(q.swapOutAmount.toString()),
    minOut: BigInt(q.minSwapOutAmount.toString()),
    feeLamports: BigInt(q.totalFee.toString()),
  };
}

export async function executeDammSwap(params: {
  connection: Connection;
  wallet: PublicKey;
  signTransaction: (tx: Transaction) => Promise<Transaction>;
  pool: string;
  direction: SwapDirection;
  amountIn: bigint;
  minOut: bigint;
}): Promise<string> {
  const { st, wsolIsB, tokenMint, tokenProgram } = await poolContext(params.connection, params.pool);
  const cp = new CpAmm(params.connection);

  const wsolAta = getAssociatedTokenAddressSync(WSOL, params.wallet, false, TOKEN_PROGRAM_ID);
  const pre: TransactionInstruction[] = [];
  const post: TransactionInstruction[] = [];


  const tx = await cp.swap({
    payer: params.wallet,
    pool: new PublicKey(params.pool),
    inputTokenMint: params.direction === 'buy' ? WSOL : tokenMint,
    outputTokenMint: params.direction === 'buy' ? tokenMint : WSOL,
    tokenAMint: st.tokenAMint,
    tokenBMint: st.tokenBMint,
    tokenAVault: st.tokenAVault,
    tokenBVault: st.tokenBVault,
    tokenAProgram: wsolIsB ? tokenProgram : TOKEN_PROGRAM_ID,
    tokenBProgram: wsolIsB ? TOKEN_PROGRAM_ID : tokenProgram,
    referralTokenAccount: null,
    amountIn: new BN(params.amountIn.toString()),
    minimumAmountOut: new BN(params.minOut.toString()),
    poolState: st,
  } as never);

  if (params.direction === 'sell') {
    const closesWsol = tx.instructions.some(
      (ix) =>
        ix.programId.equals(TOKEN_PROGRAM_ID) &&
        ix.data[0] === 9 /* CloseAccount */ &&
        ix.keys[0]?.pubkey.equals(wsolAta),
    );
    if (!closesWsol) post.push(createCloseAccountInstruction(wsolAta, params.wallet, params.wallet, [], TOKEN_PROGRAM_ID));
  }

  tx.instructions = [...pre, ...tx.instructions, ...post];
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
