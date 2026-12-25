import { Connection, PublicKey, VersionedTransaction } from '@solana/web3.js';

export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const WSOL_MINT = 'So11111111111111111111111111111111111111112';
const JUP = 'https://quote-api.jup.ag/v6';

export const usdcEnabled = () => process.env.NEXT_PUBLIC_ENABLE_USDC !== '0';

export type JupQuote = { outAmount: string; otherAmountThreshold: string; priceImpactPct: string; raw: unknown };

export async function quoteUsdcToSol(amountUsdcRaw: bigint, slippageBps = 50): Promise<JupQuote> {
  const url = `${JUP}/quote?inputMint=${USDC_MINT}&outputMint=${WSOL_MINT}&amount=${amountUsdcRaw.toString()}&slippageBps=${slippageBps}&swapMode=ExactIn`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Jupiter quote ${res.status}`);
  const j = await res.json();
  if (!j?.outAmount) throw new Error('Jupiter 无可用报价');
  return { outAmount: j.outAmount, otherAmountThreshold: j.otherAmountThreshold, priceImpactPct: j.priceImpactPct ?? '0', raw: j };
}

export async function swapUsdcToSol(opts: {
  connection: Connection;
  wallet: PublicKey;
  signTransaction: (tx: VersionedTransaction) => Promise<VersionedTransaction>;
  amountUsdcRaw: bigint;
  slippageBps?: number;
}): Promise<string> {
  const { connection, wallet, signTransaction, amountUsdcRaw, slippageBps = 50 } = opts;
  const q = await quoteUsdcToSol(amountUsdcRaw, slippageBps);
  const res = await fetch(`${JUP}/swap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quoteResponse: q.raw, userPublicKey: wallet.toBase58(), wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true, prioritizationFeeLamports: 'auto' }),
  });
  if (!res.ok) throw new Error(`Jupiter swap ${res.status}`);
  const { swapTransaction } = await res.json();
  if (!swapTransaction) throw new Error('Jupiter 未返回交易');
  const tx = VersionedTransaction.deserialize(Buffer.from(swapTransaction, 'base64'));
  const signed = await signTransaction(tx);
  const sig = await connection.sendRawTransaction(signed.serialize(), { skipPreflight: false, maxRetries: 3 });
  await connection.confirmTransaction(sig, 'confirmed');
  return sig;
}