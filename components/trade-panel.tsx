'use client';
import { useCallback, useEffect, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { getAssociatedTokenAddressSync, TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
import { PublicKey } from '@solana/web3.js';
import { executeSwap, quoteSwap, type SwapDirection } from '@/lib/trade';
import { executeDammSwap, quoteDammSwap } from '@/lib/damm-trade';
import { usdcEnabled, swapUsdcToSol } from '@/lib/jupiter-swap';
import { fmtUsdAmount, lamportsToUsd, tokensToUsd } from '@/lib/usd';
import { useNetwork } from '@/components/solana-provider';

type Props = {
  pool: string;
  mint: string;
  dbcConfig: string;
  name: string;
  symbol: string;
  lang: 'zh' | 'en';
  kind?: 'curve' | 'damm';
  dammPool?: string;
  solUsd?: number | null;
  priceUsd?: number | null;
  onClose: () => void;
  onDone: (sig: string) => void;
};

export default function TradePanel({ pool, mint, dbcConfig, name, symbol, lang, kind = 'curve', dammPool, solUsd, priceUsd, onClose, onDone }: Props) {
  const { connection } = useConnection();
  const { connected, publicKey, signTransaction } = useWallet();
  const { guard, guardDetail } = useNetwork();
  const [dir, setDir] = useState<SwapDirection>('buy');
  const [input, setInput] = useState('');
  const [slip, setSlip] = useState(100);
  const [quote, setQuote] = useState<{ out: bigint; min: bigint } | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [balance, setBalance] = useState<{ sol: number; token: number; raw: bigint | null }>({ sol: 0, token: 0, raw: null });
  const [usdcInput, setUsdcInput] = useState('');
  const [usdcBusy, setUsdcBusy] = useState(false);

  const zh = lang === 'zh';

  // A first buy also creates the Token-2022 account, and every swap pays a signature fee out of
  // the same wallet, so both must stay in the wallet — otherwise the transaction dies with
  // `custom program error: 0x1` (System Program: insufficient lamports) during preflight.
  const ATA_RENT_SOL = 0.00203928;
  const FEE_RESERVE_SOL = 0.001;
  const needsAta = balance.raw === null;
  const reserveSol = FEE_RESERVE_SOL + (needsAta ? ATA_RENT_SOL : 0);
  const maxBuySol = Math.max(0, Math.floor((balance.sol - reserveSol) * 1e6) / 1e6);
  const maxBuyLamports = BigInt(Math.max(0, Math.round(maxBuySol * 1e9)));

  const loadBalance = useCallback(async () => {
    if (!publicKey) return;
    try {
      const lamports = await connection.getBalance(publicKey);
      let token = 0;
      let raw: bigint | null = null;
      try {
        const ata = getAssociatedTokenAddressSync(new PublicKey(mint), publicKey, false, TOKEN_2022_PROGRAM_ID);
        const bal = await connection.getTokenAccountBalance(ata);
        token = bal.value.uiAmount ?? 0;
        raw = BigInt(bal.value.amount);
      } catch {
        token = 0;
      }
      setBalance({ sol: lamports / 1e9, token, raw });
    } catch {
    }
  }, [connection, publicKey, mint]);

  useEffect(() => {
    queueMicrotask(loadBalance);
  }, [loadBalance]);

  const amountInFor = useCallback((v: number): bigint => {
    if (dir === 'buy') {
      const amt = BigInt(Math.round(v * 1e9));
      return maxBuyLamports > 0n && amt > maxBuyLamports ? maxBuyLamports : amt;
    }
    const amt = BigInt(Math.round(v * 1e6));
    return balance.raw != null && amt > balance.raw ? balance.raw : amt;
  }, [dir, balance.raw, maxBuyLamports]);
  const rawToInput = (raw: bigint) => (Number(raw) / 1e6).toFixed(6).replace(/\.?0+$/, '');

  useEffect(() => {
    const v = Number(input);
    if (!Number.isFinite(v) || v <= 0) {
      queueMicrotask(() => setQuote(null));
      return;
    }
    let dead = false;
    const t = setTimeout(async () => {
      setQuoting(true);
      try {
        const amountIn = amountInFor(v);
        const q =
          kind === 'damm' && dammPool
            ? await quoteDammSwap({ connection, pool: dammPool, direction: dir, amountIn, slippageBps: slip })
            : await quoteSwap({ connection, pool, dbcConfig, direction: dir, amountIn, slippageBps: slip });
        if (!dead) setQuote({ out: q.outAmount, min: q.minOut });
      } catch (e) {
        if (!dead) {
          setQuote(null);
          setMsg((e as Error).message);
        }
      } finally {
        if (!dead) setQuoting(false);
      }
    }, 350);
    return () => {
      dead = true;
      clearTimeout(t);
    };
  }, [input, dir, slip, connection, pool, dbcConfig, kind, dammPool, balance.raw, amountInFor]);

  const submit = async () => {
    setMsg('');
    if (guard !== 'ok') return setMsg(`地址校验未通过（${guard}），已停止签名 / address verification required: ${guardDetail}`);
    if (!connected || !publicKey || !signTransaction) return setMsg(zh ? '请先连接钱包' : 'Connect a wallet first');
    const v = Number(input);
    if (!Number.isFinite(v) || v <= 0) return setMsg(zh ? '请输入数量' : 'Enter an amount');
    if (!quote) return setMsg(zh ? '报价还没回来' : 'Wait for the quote');
    setBusy(true);
    try {
      const amountIn = amountInFor(v);
      const sig =
        kind === 'damm' && dammPool
          ? await executeDammSwap({
              connection,
              wallet: publicKey,
              signTransaction,
              pool: dammPool,
              direction: dir,
              amountIn,
              minOut: quote.min,
            })
          : await executeSwap({
              connection,
              wallet: publicKey,
              signTransaction,
              pool,
              direction: dir,
              amountIn,
              minOut: quote.min,
              onSent: (s) =>
                setMsg(zh ? `已发送：${s.slice(0, 8)}… 等待确认` : `Sent: ${s.slice(0, 8)}… waiting for confirmation`),
            });
      onDone(sig);
      await loadBalance();
      setMsg(zh ? `成功：${sig.slice(0, 8)}…` : `Done: ${sig.slice(0, 8)}…`);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const convertUsdc = async () => {
    if (guard !== 'ok') return setMsg(`地址校验未通过（${guard}），已停止签名 / address verification required: ${guardDetail}`);
    if (!connected || !publicKey || !signTransaction) return setMsg(zh ? '请先连接钱包' : 'Connect a wallet first');
    const v = Number(usdcInput);
    if (!Number.isFinite(v) || v <= 0) return setMsg(zh ? '请输入 USDC 数量' : 'Enter a USDC amount');
    setUsdcBusy(true);
    setMsg('');
    try {
      const raw = BigInt(Math.round(v * 1e6));
      const sig = await swapUsdcToSol({
        connection,
        wallet: publicKey,
        signTransaction: signTransaction as unknown as (tx: import('@solana/web3.js').VersionedTransaction) => Promise<import('@solana/web3.js').VersionedTransaction>,
        amountUsdcRaw: raw,
        slippageBps: slip,
      });
      await loadBalance();
      setUsdcInput('');
      setMsg(zh ? `USDC→SOL 成功：${sig.slice(0, 8)}…，现在可用 SOL 买入` : `USDC→SOL done: ${sig.slice(0, 8)}… — now buy with SOL`);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setUsdcBusy(false);
    }
  };

  const usdOf = (rawAmt: bigint) =>
    dir === 'buy' ? tokensToUsd(rawAmt, priceUsd) : lamportsToUsd(rawAmt, solUsd);
  const withUsd = (rawAmt: bigint, base: string) => {
    const u = usdOf(rawAmt);
    return u == null ? base : `${base} ≈ ${fmtUsdAmount(u)}`;
  };
  const outText = quote
    ? dir === 'buy'
      ? withUsd(quote.out, `${(Number(quote.out) / 1e6).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${symbol}`)
      : withUsd(quote.out, `${(Number(quote.out) / 1e9).toFixed(4)} SOL`)
    : '—';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl border border-black/10 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="font-semibold text-black">
            {name} <span className="text-xs text-black/40">${symbol}</span>
            {kind === 'damm' && (
              <div className="mt-0.5 text-[10px] font-normal text-emerald-700">
                {zh ? '已毕业 · DAMM v2 池交易' : 'Graduated · trading on the DAMM v2 pool'}
              </div>
            )}
          </div>
          <button onClick={onClose} className="text-sm text-black/40 hover:text-black">✕</button>
        </div>

        <div className="mt-4 flex rounded-full bg-black/5 p-1 text-sm">
          {(['buy', 'sell'] as SwapDirection[]).map((d) => (
            <button
              key={d}
              onClick={() => {
                setDir(d);
                setInput('');
                setQuote(null);
                setMsg('');
              }}
              className={`flex-1 rounded-full py-1.5 transition ${dir === d ? 'bg-purple-700 text-white' : 'text-black/55'}`}
            >
              {d === 'buy' ? (zh ? '买入' : 'Buy') : zh ? '卖出' : 'Sell'}
            </button>
          ))}
        </div>

        <label className="mt-4 block text-xs text-black/50">
          {dir === 'buy' ? (zh ? '支付 SOL' : 'Pay SOL') : zh ? `卖出 ${symbol}` : `Sell ${symbol}`}
        </label>
        <div className="mt-1 flex items-center gap-2 rounded-xl border border-black/15 px-3 py-2">
          <input
            value={input}
            onChange={(e) => {
              const next = e.target.value.replace(/[^0-9.]/g, '');
              const n = Number(next);
              if (dir === 'buy' && connected && Number.isFinite(n) && n > maxBuySol) {
                setInput(maxBuySol > 0 ? String(maxBuySol) : '');
                return;
              }
              setInput(next);
            }}
            placeholder="0.0"
            className="min-w-0 flex-1 bg-transparent text-lg font-semibold text-black outline-none"
          />
          {dir === 'buy' && connected && maxBuySol > 0 && (
            <button
              onClick={() => setInput(String(maxBuySol))}
              className="rounded-full border border-black/15 px-2 py-0.5 text-[10px] text-black/60"
            >
              MAX {maxBuySol.toFixed(4)}
            </button>
          )}
          {dir === 'sell' && balance.raw != null && balance.raw > 0n && (
            <button
              onClick={() => setInput(rawToInput(balance.raw!))}
              className="rounded-full border border-black/15 px-2 py-0.5 text-[10px] text-black/60"
            >
              MAX {balance.token.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </button>
          )}
          <span className="text-xs text-black/40">{dir === 'buy' ? 'SOL' : symbol}</span>
        </div>
        <div className="mt-1 text-[10px] text-black/35">
          {zh ? '余额' : 'Balance'}：{balance.sol.toFixed(4)} SOL · {balance.token.toLocaleString(undefined, { maximumFractionDigits: 2 })} {symbol}
        </div>
        {dir === 'buy' && connected && (
          <div className="mt-1 text-[10px] text-black/35">
            {zh
              ? `可买上限 ${maxBuySol.toFixed(4)} SOL（已预留 ${needsAta ? '0.0020 账户租金 + ' : ''}0.001 手续费）`
              : `Max ${maxBuySol.toFixed(4)} SOL (reserving ${needsAta ? '0.0020 account rent + ' : ''}0.001 fee)`}
          </div>
        )}

        <div className="mt-4 flex items-center gap-2 text-xs text-black/50">
          <span>{zh ? '滑点' : 'Slippage'}</span>
          {[50, 100, 300].map((b) => (
            <button
              key={b}
              onClick={() => setSlip(b)}
              className={`rounded-full border px-2 py-0.5 ${slip === b ? 'border-purple-600 text-purple-700' : 'border-black/15 text-black/55'}`}
            >
              {(b / 100).toFixed(b === 50 ? 1 : 0)}%
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-xl bg-black/[0.03] p-3 text-xs text-black/60">
          <div className="flex justify-between">
            <span>{zh ? '预计到手' : 'You receive'}</span>
            <b className="text-black/80">{quoting ? '…' : outText}</b>
          </div>
          {quote && (
            <div className="mt-1 flex justify-between text-[10px] text-black/45">
              <span>{zh ? '最少到手（含滑点）' : 'Min received'}</span>
              <span>
                {dir === 'buy'
                  ? `${(Number(quote.min) / 1e6).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${symbol}`
                  : `${(Number(quote.min) / 1e9).toFixed(4)} SOL`}
              </span>
            </div>
          )}
        </div>

        {msg && <div className="mt-3 break-all text-xs text-red-600">{msg}</div>}

        <button
          onClick={submit}
          disabled={busy || quoting}
          className="mt-4 w-full rounded-xl bg-purple-700 py-3 text-sm font-semibold text-white transition disabled:opacity-40"
        >
          {busy ? (zh ? '处理中…' : 'Working…') : dir === 'buy' ? (zh ? '确认买入' : 'Confirm buy') : zh ? '确认卖出' : 'Confirm sell'}
        </button>
        <p className="mt-2 text-center text-[10px] text-black/35">
          {zh ? '交易由你的钱包签名，平台不代签、不抽成' : 'Signed by your wallet — the platform never signs or takes a cut'}
        </p>

        {usdcEnabled() && dir === 'buy' && (
          <div className="mt-4 rounded-xl border border-purple-200 bg-purple-50/50 p-3">
            <div className="text-xs font-semibold text-purple-700">{zh ? '用 USDC 充值 SOL（Jupiter）' : 'Top up SOL with USDC (Jupiter)'}</div>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-black/15 bg-white px-3 py-2">
              <input
                value={usdcInput}
                onChange={(e) => setUsdcInput(e.target.value.replace(/[^0-9.]/g, ''))}
                placeholder="0.0"
                className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-black outline-none"
              />
              <span className="text-xs text-black/40">USDC</span>
            </div>
            <button
              onClick={convertUsdc}
              disabled={usdcBusy}
              className="mt-2 w-full rounded-lg bg-purple-600 py-2 text-xs font-semibold text-white transition disabled:opacity-40"
            >
              {usdcBusy ? (zh ? '兑换中…' : 'Swapping…') : zh ? '兑换为 SOL' : 'Swap to SOL'}
            </button>
            <p className="mt-1 text-[10px] text-black/40">
              {zh ? '主网功能：先把 USDC 换成 SOL，再用 SOL 买入；合约税逻辑不变。' : 'Mainnet: convert USDC to SOL first, then buy with SOL; contract tax unchanged.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
