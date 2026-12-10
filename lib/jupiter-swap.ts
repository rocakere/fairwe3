/**
 * Jupiter USDC→SOL 兑换层（决策 5）。
 * 合约侧税逻辑不变、仍只收 SOL；这里只是给用户的 USDC 余额加一条「先换成 SOL 再交易」的通道。
 * 这是设计清单里明确要求常驻的入口：默认开启，只有显式设 NEXT_PUBLIC_ENABLE_USDC=0 才隐藏
 * （devnet 没有 Jupiter 报价接口时用它临时关掉，避免点了报错）。
 */
import { Connection, PublicKey, VersionedTransaction } from '@solana/web3.js';

export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'; // 主网 USDC（6 位小数）
export const WSOL_MINT = 'So11111111111111111111111111111111111111112';
const JUP = 'https://quote-api.jup.ag/v6';

export const usdcEnabled = () => process.env.NEXT_PUBLIC_ENABLE_USDC !== '0';

export type JupQuote = { outAmount: string; otherAmountThreshold: string; priceImpactPct: string; raw: unknown };

/** 报价：USDC（原始单位）→ SOL（lamports）。 */
export async function quoteUsdcToSol(amountUsdcRaw: bigint, slippageBps = 50): Promise<JupQuote> {
  const url = `${JUP}/quote?inputMint=${USDC_MINT}&outputMint=${WSOL_MINT}&amount=${amountUsdcRaw.toString()}&slippageBps=${slippageBps}&swapMode=ExactIn`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Jupiter quote ${res.status}`);
  const j = await res.json();
  if (!j?.outAmount) throw new Error('Jupiter 无可用报价');
  return { outAmount: j.outAmount, otherAmountThreshold: j.otherAmountThreshold, priceImpactPct: j.priceImpactPct ?? '0', raw: j };
}

/** 执行 USDC→SOL：取 swap 交易、钱包签名、上链。返回签名。 */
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