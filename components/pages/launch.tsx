'use client';
import { useEffect, useRef, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { dict, type Lang } from '@/lib/i18n';
import { launchToken, probeLaunch, type LaunchStep } from '@/lib/launch';
import { useNetwork } from '@/components/solana-provider';
import {
  reserveMintLease,
  finishMintLease,
  loadLease,
  saveLease,
  clearLease,
  type MintLease,
} from '@/lib/mint-lease-client';
import { compressTokenImage } from '@/lib/launch-image';

type ExitChoice = 'creator' | 'fair_vault' | 'program';
type Stage = 'upload' | LaunchStep;

// Same normalisation as the upload route: bare domains and bare handles are
// turned into absolute https URLs, everything else is rejected before we send.
const normalizeLink = (raw: string) => {
  const value = raw.trim().replace(/^@+/, '').replace(/^\/+/, '');
  if (!value) return '';
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value) ? value : `https://${value}`;
};

const linkBad = (raw: string): string | null => {
  const value = normalizeLink(raw);
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.includes('.') ? null : value;
  } catch {
    return value;
  }
};

export default function LaunchContent({ lang }: { lang: Lang }) {
  const t = dict[lang].launch;
  const { network, guard, guardDetail } = useNetwork();
  const { connection } = useConnection();
  const { connected, publicKey, signTransaction, signMessage } = useWallet();
  const fileRef = useRef<HTMLInputElement>(null);
  const leaseRef = useRef<MintLease | null>(null);
  const leaseOwnerRef = useRef<string>('');
  const [busy, setBusy] = useState(false);
  const [mint, setMint] = useState('');
  const [stage, setStage] = useState<Stage | null>(null);
  const [error, setError] = useState('');
  const [maybeOnChain, setMaybeOnChain] = useState(false);
  const [reconciled, setReconciled] = useState(false);
  const [routeAck, setRouteAck] = useState(false);
  const [info, setInfo] = useState<{ pool?: string; buySignature?: string }>({});
  const [form, setForm] = useState({
    name: '',
    symbol: '',
    image: '',
    website: '',
    x: '',
    telegram: '',
    description: '',
    devBuy: '',
    exitChoice: 'creator' as ExitChoice,
    exitProgramAddr: '',
  });

  const [issuanceMode, setIssuanceMode] = useState<string>('closed');
  useEffect(() => {
    let alive = true;
    fetch('/api/issuance-status', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => { if (alive) setIssuanceMode(typeof j?.mode === 'string' ? j.mode : 'closed'); })
      .catch(() => { if (alive) setIssuanceMode('closed'); });
    return () => { alive = false; };
  }, []);
  const launchClosed = !network.dbcConfig || issuanceMode !== 'open';
  const closedMessage =
    network.id === 'mainnet'
      ? lang === 'en'
        ? 'Mainnet is live, but issuance is closed on this server'
        : '主网已上线，但本服务器当前未开放发行'
      : lang === 'en'
        ? 'Token launches are not configured on this network'
        : '当前网络尚未配置发币参数';
  const closedDetail =
    network.id === 'mainnet'
      ? lang === 'en'
        ? 'The FAIR mother token launched on Solana mainnet on 2026-12-25 and trades on the DBC curve and external DEXs. Child-token issuance opens in stages; this page reflects the server issuance gate.'
        : 'FAIR 母币已于 2026-12-25 在 Solana 主网发行，在 DBC 曲线与外部 DEX 交易。子币发行按阶段开放，本页状态以服务器发行闸为准。'
      : lang === 'en'
        ? 'Launching requires a DBC partner config for this network.'
        : '发币需要该网络已配置 DBC partner config。';

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const pickImage = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setError(t.alertImageType);
    try {
      const compressed = await compressTokenImage(file);
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('IMAGE_READ'));
        reader.readAsDataURL(compressed);
      });
      setError('');
      setForm((prev) => ({ ...prev, image: dataUrl }));
    } catch {
      setError(t.alertImageSize);
    }
  };

  const stageText = (s: Stage | null) => {
    switch (s) {
      case 'upload':
        return t.stepUpload;
      case 'register':
        return t.stepRegister;
      case 'pool':
        return t.stepPool;
      default:
        return t.stepPrepare;
    }
  };

  const submit = async () => {
    setError('');
    setMaybeOnChain(false);
    if (!connected || !publicKey || !signTransaction || !signMessage) return setError(t.alertConnect);
    if (!network.programId) return setError(t.alertNoProgram.replace('{net}', network.label));
    if (guard !== 'ok') return setError(`链上地址未通过校验（${guard}），已停止签名 / address verification required: ${guardDetail}`);
    if (launchClosed) return setError(`${closedMessage} — ${closedDetail}`);
    if (!form.name.trim() || !form.symbol.trim()) return setError(t.alertName);
    if (!form.image) return setError(t.alertImage);
    const links: Array<[string, string]> = [
      [t.fWeb, form.website],
      [t.fX, form.x],
      [t.fTg, form.telegram],
    ];
    for (const [label, raw] of links) {
      const bad = linkBad(raw);
      if (bad) return setError(t.alertLinkBad.replace('{field}', label).replace('{value}', raw.trim()));
    }
    let exitProgram: string | undefined;
    if (form.exitChoice === 'program') {
      const addr = form.exitProgramAddr.trim();
      if (!addr) return setError(t.alertRouteEmpty);
      let pk: PublicKey;
      try { pk = new PublicKey(addr); } catch { return setError(t.alertRouteBad); }
      const acc = await connection.getAccountInfo(pk, 'confirmed');
      if (!acc) return setError(t.alertRouteBad);
      if (acc.owner.toBase58() === '11111111111111111111111111111111') return setError(t.alertRouteBad);
      if (acc.executable) return setError(t.alertRouteBad);
      if (acc.owner.toBase58() === network.programId) return setError(t.alertRouteBad);
      exitProgram = pk.toBase58();
    }
    const devBuy = form.devBuy.trim() === '' ? 0 : Number(form.devBuy);
    if (!Number.isFinite(devBuy) || devBuy < 0) return setError(t.alertDevBuy);
    if (busy) return;

    setBusy(true);
    setMint('');
    setInfo({});
    setReconciled(false);
    setStage('upload');
    let lease: MintLease | null = null;
    try {
      const [hdr, b64] = form.image.split(',');
      const mime = hdr.match(/data:([^;]+)/)?.[1] ?? 'image/png';
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: mime });
      const fd = new FormData();
      fd.append('file', blob, 'token.png');
      fd.append('name', form.name);
      fd.append('symbol', form.symbol);
      fd.append('description', form.description);
      fd.append('website', normalizeLink(form.website));
      fd.append('x', normalizeLink(form.x));
      fd.append('telegram', normalizeLink(form.telegram));
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `upload failed (${res.status})`);
      }
      const { uri } = await res.json();

      if (!leaseRef.current || leaseOwnerRef.current !== publicKey.toBase58()) {
        const stored = loadLease(publicKey.toBase58());
        if (stored) {
          leaseRef.current = stored.lease;
          leaseOwnerRef.current = publicKey.toBase58();
        }
      }
      lease = leaseRef.current || await reserveMintLease(publicKey, signMessage);
      leaseRef.current = lease;
      leaseOwnerRef.current = publicKey.toBase58();
      saveLease(publicKey.toBase58(), lease, lease.mint);
      setMaybeOnChain(true);
      const out = await launchToken(connection, publicKey, signTransaction, {
        name: form.name.trim(),
        symbol: form.symbol.trim(),
        uri,
        mintLease: lease,
        exitMode: form.exitChoice === 'program' ? 2 : form.exitChoice === 'fair_vault' ? 1 : 0,
        exitProgram,
        devBuySol: devBuy,
        programId: network.programId,
        dbcConfig: network.dbcConfig,
        onStep: (s) => setStage(s),
      });
      setMint(out.mint);
      setInfo({ pool: out.pool, buySignature: out.buySignature });
      await finishMintLease(lease.leaseId, 'commit');
      clearLease();
      lease = null;
      leaseRef.current = null;
      leaseOwnerRef.current = '';
    } catch (e) {
      if (lease) await finishMintLease(lease.leaseId, 'commit');
      const msg = (e as Error).message ?? String(e);
      if (lease) {
        const probe = await probeLaunch(
          connection,
          lease,
          network.dbcConfig,
          network.programId,
        ).catch(() => null);
        if (probe?.tokenConfigExists) {
          setMint(probe.mint);
          setInfo({ pool: probe.pool });
          setReconciled(true);
          setError('');
          clearLease();
          return;
        }
        if (probe?.mintExists) {
          setError(
            `只完成了建池、链上没有登记成功：${msg}（mint：${probe.mint}，曲线池：${probe.pool}；这个 mint 已占用，重试会沿用同一 mint 续跑；若一直失败说明这张曲线表或出口参数有问题）`,
          );
          return;
        }
      }
      setError(`${t.alertFail}: ${msg}${lease ? '（可在本页重试，将沿用同一 mint 续跑）' : ''}`);
    } finally {
      setStage(null);
      setBusy(false);
    }
  };

  const field =
    'w-full rounded border border-black/20 bg-white px-3 py-2 text-sm outline-none focus:border-purple-500';
  const label = 'mb-1 block text-sm text-black/60';

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-center text-2xl font-bold text-black sm:text-3xl">{t.title}</h1>
      <p className="mt-2 px-2 text-center text-sm text-black/50">{t.sub}</p>

      <div className="mt-6 rounded border border-amber-300 bg-amber-50 px-3 py-3 text-xs leading-5 text-amber-800 sm:px-4">
        {t.notice}
      </div>

      <div className="mt-6 space-y-4 rounded-xl border border-black/10 bg-white/60 p-4 sm:p-6">
        <div>
          <label className={label}>{t.fName}</label>
          <input name="name" value={form.name} onChange={handleChange} className={field} placeholder={t.phName} />
        </div>
        <div>
          <label className={label}>{t.fSymbol}</label>
          <input name="symbol" value={form.symbol} onChange={handleChange} className={field} placeholder={t.phSymbol} />
        </div>
        <div className="rounded-lg border border-purple-200 bg-purple-50/60 px-3 py-2">
          <div className="text-[10px] text-black/45">{t.fPreview}</div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <span className={`font-bold ${form.symbol.trim() ? 'text-black' : 'text-black/30'}`}>
              {form.symbol.trim() || 'SYMBOL'}
            </span>
            <span className={form.name.trim() ? 'text-black/40' : 'text-black/25'}>
              {form.name.trim() || (lang === 'en' ? 'Name' : '名称')}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={label}>{t.fSupply}</label>
            <div className="rounded border border-black/10 bg-black/5 px-3 py-2 text-sm text-black/50">1,000,000,000</div>
          </div>
          <div>
            <label className={label}>{t.fDecimals}</label>
            <div className="rounded border border-black/10 bg-black/5 px-3 py-2 text-sm text-black/50">6</div>
          </div>
        </div>

        <div>
          <label className={label}>{t.fDev}</label>
          <input
            name="devBuy"
            value={form.devBuy}
            onChange={handleChange}
            className={field}
            placeholder={t.phDev}
            inputMode="decimal"
          />
          <div className="mt-1 text-xs leading-5 text-black/45">{t.devHint}</div>
        </div>

        <div>
          <label className={label}>{t.fImage}</label>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => pickImage(e.target.files?.[0])}
          />
          <div
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              pickImage(e.dataTransfer.files?.[0]);
            }}
            className="flex cursor-pointer items-center gap-3 rounded border border-dashed border-black/20 bg-white px-3 py-3 transition hover:border-purple-500 sm:gap-4 sm:px-4 sm:py-4"
          >
            {form.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.image} alt="token" className="h-14 w-14 shrink-0 rounded object-cover sm:h-16 sm:w-16" />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded bg-black/5 text-2xl text-black/30 sm:h-16 sm:w-16">
                +
              </div>
            )}
            <div className="min-w-0 text-xs leading-5 text-black/50">
              <div className="text-sm text-black/70">{form.image ? t.uploadChange : t.uploadPick}</div>
              <div>{t.uploadHint}</div>
            </div>
            {form.image && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setForm((prev) => ({ ...prev, image: '' }));
                }}
                className="ml-auto shrink-0 rounded px-2 py-1 text-xs text-red-500 hover:bg-red-50"
              >
                {t.uploadRemove}
              </button>
            )}
          </div>
        </div>

        <div>
          <label className={label}>{t.fDesc}</label>
          <textarea name="description" value={form.description} onChange={handleChange} className={field} rows={3} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className={label}>{t.fWeb}</label>
            <input name="website" value={form.website} onChange={handleChange} className={field} placeholder="https://" />
          </div>
          <div>
            <label className={label}>{t.fX}</label>
            <input name="x" value={form.x} onChange={handleChange} className={field} placeholder="https://x.com/..." />
          </div>
          <div>
            <label className={label}>{t.fTg}</label>
            <input name="telegram" value={form.telegram} onChange={handleChange} className={field} placeholder="https://t.me/..." />
          </div>
        </div>

        <div className="rounded border border-black/10 bg-black/5 px-3 py-3 text-xs leading-6 text-black/60 sm:px-4">
          <div className="text-sm font-semibold text-black/80">{t.taxTitle}</div>
          <div>{t.taxLine}</div>
        </div>

        <div>
          <label className={label}>{t.fDir}</label>
          <select name="exitChoice" value={form.exitChoice} onChange={handleChange} className={field}>
            <option value="creator">{t.dirCreator}</option>
            <option value="fair_vault">{t.dirVault}</option>
            <option value="program">{t.dirProgram}</option>
          </select>
          {form.exitChoice === 'program' ? (
            <>
              <input
                name="exitProgramAddr"
                value={form.exitProgramAddr}
                onChange={handleChange}
                placeholder={t.fRouteAddr}
                className={`${field} mt-2 font-mono text-xs`}
              />
              <div className="mt-1 text-xs leading-5 text-black/45">{t.dirProgramHint}</div>
              <label className="mt-2 flex items-start gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                <input
                  type="checkbox"
                  checked={routeAck}
                  onChange={(e) => setRouteAck(e.target.checked)}
                  className="mt-0.5"
                />
                <span>{t.dirProgramConfirm}</span>
              </label>
            </>
          ) : (
            <div className="mt-1 text-xs leading-5 text-black/45">{t.dirHint}</div>
          )}
        </div>

        {launchClosed && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-3 text-xs leading-6 text-amber-900 sm:px-4 sm:py-4">
            <div className="text-sm font-semibold">{closedMessage}</div>
            <div>{closedDetail}</div>
          </div>
        )}

        <div className="rounded-xl border border-purple-200 bg-purple-50 px-3 py-3 text-xs leading-6 text-purple-900 sm:px-4 sm:py-4">
          <div className="text-sm font-semibold">{t.jitoTitle}</div>
          <div>{t.jitoBody}</div>
          <div className="mt-1 text-purple-700/80">{t.jitoTip}</div>
        </div>

        {busy && (
          <div className="rounded border border-blue-200 bg-blue-50 px-3 py-3 text-xs leading-5 text-blue-800">
            <div className="font-semibold">{stageText(stage)}</div>
            <div className="mt-1 text-blue-700/70">{t.stepHint}</div>
          </div>
        )}
        {!busy && error && (
          <div className="rounded border border-red-200 bg-red-50 px-3 py-3 text-xs leading-5 text-red-800">
            <div className="font-semibold">{t.errTitle}</div>
            <div className="mt-1 break-all">{error}</div>
            {maybeOnChain && <div className="mt-1 text-red-700/70">{t.errHint}</div>}
          </div>
        )}

        {mint && (
          <div className="rounded border border-green-200 bg-green-50 px-3 py-3 text-xs leading-5 text-green-800">
            <div className="font-semibold">{t.launched}</div>
            <div className="mt-1 break-all font-mono">{mint}</div>
            {info.pool && (
              <div className="mt-2">
                <div className="font-semibold">{t.poolAddr}</div>
                <div className="break-all font-mono">{info.pool}</div>
              </div>
            )}
            {info.buySignature && (
              <div className="mt-1 break-all font-mono text-green-700/80">
                {t.buySig}: {info.buySignature}
              </div>
            )}
            {reconciled && (
              <div className="mt-2 text-amber-700">
                界面报了错，但链上 token_config 已登记：发射其实成功，无需重发。
              </div>
            )}
          </div>
        )}

        <button
          onClick={submit}
          disabled={!connected || busy || launchClosed || (form.exitChoice === 'program' && !routeAck)}
          className="w-full rounded bg-purple-600 py-3 font-bold text-white transition hover:bg-purple-700 disabled:bg-black/20"
        >
          {launchClosed
            ? closedMessage
            : busy
              ? t.btnBusy
              : connected
                ? t.btnLaunch
                : t.btnConnect}
        </button>
        <div className="text-center text-[11px] text-black/40">{t.netLine.replace('{net}', network.label)}</div>
      </div>
    </main>
  );
}
