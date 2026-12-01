'use client';
import { useCallback, useEffect, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey, Transaction, TransactionInstruction, SystemProgram } from '@solana/web3.js';
import { createHash } from 'crypto';
import type { Lang } from '@/lib/i18n';
import { useNetwork } from '@/components/solana-provider';

type ClaimInfo = {
  ok: boolean;
  round: number | null;
  amount?: number;
  proof?: string[];
  root?: string;
  programId?: string;
  claimed?: boolean;
  reason?: string;
  error?: string;
};

const u64le = (v: bigint) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, v, true);
  return b;
};
const u32le = (n: number) => {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n, true);
  return b;
};
const disc = (name: string) =>
  Buffer.from(createHash('sha256').update(`global:${name}`).digest().subarray(0, 8));

/** 分红申领入口（决策 11）：挂在首页分红金库卡片后。凭 Merkle proof 自领 SOL。 */
export default function DividendClaim({ lang }: { lang: Lang }) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const { network, guard, guardDetail } = useNetwork();
  const [info, setInfo] = useState<ClaimInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    if (!publicKey) { setInfo(null); return; }
    try {
      const r = await fetch(`/api/dividend?wallet=${publicKey.toBase58()}&net=${network.id}`);
      setInfo(await r.json());
    } catch {
      setInfo({ ok: false, round: null, error: 'fetch failed' });
    }
  }, [publicKey, network.id]);

  useEffect(() => { load(); }, [load]);

  const claim = async () => {
    if (guard === 'tampered') { setMsg(`地址校验失败，已停止签名 / address verification failed: ${guardDetail}`); return; }
    if (!publicKey || !info?.amount || !info.proof || info.round === null || !info.programId) return;
    setBusy(true); setMsg('');
    try {
      const programId = new PublicKey(info.programId);
      const pda = (seeds: (Buffer | Uint8Array)[]) =>
        PublicKey.findProgramAddressSync(seeds.map((s) => Buffer.from(s)), programId)[0];
      const roundLe = u64le(BigInt(info.round));
      const config = pda([Buffer.from('config')]);
      const dividendVault = pda([Buffer.from('dividend_vault')]);
      const roundState = pda([Buffer.from('round'), roundLe]);
      const claimRecord = pda([Buffer.from('claim'), roundLe, publicKey.toBuffer()]);
      const proofBufs = info.proof.map((h) => Buffer.from(h, 'hex'));
      const data = Buffer.concat([
        disc('claim_dividend'),
        u64le(BigInt(info.amount)),
        u32le(proofBufs.length),
        ...proofBufs,
      ]);
      const ix = new TransactionInstruction({
        programId,
        keys: [
          { pubkey: config, isSigner: false, isWritable: true },
          { pubkey: dividendVault, isSigner: false, isWritable: true },
          { pubkey: roundState, isSigner: false, isWritable: true },
          { pubkey: claimRecord, isSigner: false, isWritable: true },
          { pubkey: publicKey, isSigner: true, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        data,
      });
      const tx = new Transaction().add(ix);
      const sig = await sendTransaction(tx, connection);
      await connection.confirmTransaction(sig, 'confirmed');
      setMsg(lang === 'en' ? `Claimed! ${sig.slice(0, 12)}…` : `已申领！${sig.slice(0, 12)}…`);
      await load();
    } catch (e) {
      setMsg((e as Error).message?.slice(0, 160) || 'claim failed');
    } finally {
      setBusy(false);
    }
  };

  const label = lang === 'en' ? 'Claim dividend' : '分红申领';
  return (
    <div className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-sm font-semibold text-black">
        {label}
        <span className="ml-2 text-xs font-normal text-black/45">
          {!publicKey
            ? (lang === 'en' ? 'connect wallet to check' : '连接钱包查询应得份额')
            : info?.claimed
              ? (lang === 'en' ? `claimed · round ${info.round}` : `已申领 · round ${info.round}`)
              : info?.amount
                ? `${(info.amount / 1e9).toFixed(6)} SOL · round ${info.round}`
                : (lang === 'en' ? 'no claimable share this round' : '本轮无可申领份额')}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {msg && <span className="text-[11px] text-black/55 max-w-[220px] truncate" title={msg}>{msg}</span>}
        <button
          onClick={claim}
          disabled={busy || !publicKey || !info?.amount || !!info?.claimed}
          className="text-[11px] px-3 py-1 rounded border border-purple-300 bg-purple-50 text-purple-700 hover:bg-purple-100 disabled:opacity-40"
        >
          {busy ? (lang === 'en' ? 'Claiming…' : '申领中…') : info?.claimed ? (lang === 'en' ? 'Claimed' : '已申领') : (lang === 'en' ? 'Claim' : '申领')}
        </button>
      </div>
    </div>
  );
}