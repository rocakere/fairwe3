'use client';
import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import type { Adapter } from '@solana/wallet-adapter-base';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom';
import { SolflareWalletAdapter } from '@solana/wallet-adapter-solflare';
import { useStandardWalletAdapters } from '@solana/wallet-standard-wallet-adapter-react';
import '@solana/wallet-adapter-react-ui/styles.css';
import { DEFAULT_NETWORK, getNetwork, isNetworkId, rpcEndpointFor, type NetworkId, type NetworkInfo } from '@/lib/networks';
import { verifyNetwork, type GuardState } from '@/lib/chain-guard';

const STORAGE_KEY = 'flp.network.v2';

type NetworkContextValue = {
  network: NetworkInfo;
  setNetwork: (id: NetworkId) => void;
  guard: GuardState;
  guardDetail: string;
};

const NetworkContext = createContext<NetworkContextValue | null>(null);

export function useNetwork() {
  const ctx = useContext(NetworkContext);
  if (!ctx) throw new Error('useNetwork must be used inside SolanaProvider');
  return ctx;
}

export function SolanaProvider({ children }: { children: ReactNode }) {
  const [netId, setNetId] = useState<NetworkId>(DEFAULT_NETWORK);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) || '';
    if (isNetworkId(saved)) queueMicrotask(() => setNetId(saved));
  }, []);

  const setNetwork = useCallback((id: NetworkId) => {
    setNetId(id);
    try {
      window.localStorage.setItem(STORAGE_KEY, id);
    } catch {
    }
  }, []);

  const network = useMemo(() => getNetwork(netId), [netId]);

  const [guard, setGuard] = useState<GuardState>('checking');
  const [guardDetail, setGuardDetail] = useState('');
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setGuard('checking');
      setGuardDetail('');
    });
    verifyNetwork(network).then((r) => {
      if (cancelled) return;
      setGuard(r.state);
      setGuardDetail(r.detail);
    });
    return () => {
      cancelled = true;
    };
  }, [network]);

  const legacyWallets = useMemo(() => {
    const candidates = [new PhantomWalletAdapter(), new SolflareWalletAdapter()];
    return candidates.filter(
      (w) => String((w as unknown as { readyState: string }).readyState) === 'Installed'
    );
  }, []);

  const standardWallets = useStandardWalletAdapters(legacyWallets);

  const [mobileAdapter, setMobileAdapter] = useState<Adapter | null>(null);
  useEffect(() => {
    if (!/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return;
    let cancelled = false;
    import('@solana-mobile/wallet-adapter-mobile')
      .then((m) => {
        if (cancelled) return;
        const adapter = new m.SolanaMobileWalletAdapter({
          addressSelector: m.createDefaultAddressSelector(),
          appIdentity: {
            name: 'FLP Backers',
            uri: typeof window !== 'undefined' ? window.location.origin : 'https://flp-backers.vercel.app',
            icon: '/logo.png',
          },
          authorizationResultCache: m.createDefaultAuthorizationResultCache(),
          chain: `solana:${network.id}` as `${string}:${string}`,
          onWalletNotFound: m.createDefaultWalletNotFoundHandler(),
        });
        setMobileAdapter(adapter as unknown as Adapter);
      })
      .catch(() => {
      });
    return () => {
      cancelled = true;
    };
  }, [network.id]);

  const wallets = useMemo(
    () => (mobileAdapter ? [...standardWallets, mobileAdapter] : standardWallets),
    [standardWallets, mobileAdapter],
  );

  return (
    <NetworkContext.Provider value={{ network, setNetwork, guard, guardDetail }}>
      <ConnectionProvider
        key={network.id}
        endpoint={rpcEndpointFor(network)}
        config={{ commitment: 'confirmed' }}
      >
        <WalletProvider wallets={wallets} autoConnect>
          <WalletModalProvider>
            {guard === 'tampered' && (
              <div className="sticky top-0 z-[100] border-b-2 border-red-600 bg-red-600 px-4 py-3 text-center text-sm font-bold leading-6 text-white print:hidden">
                ⚠ 地址校验失败：页面合约地址与链上推导不一致，已停止一切签名交互。请勿签名，并到审计页核对 Arweave 带外锚。
                <div className="mt-1 break-all font-mono text-xs font-normal text-red-100">{guardDetail}</div>
                <div className="mt-1 text-xs font-normal text-red-100">
                  Address verification failed: on-chain derivation does not match this page. All signing is disabled. Check the out-of-band anchor on the Audit page.
                </div>
              </div>
            )}
            {guard === 'unreachable' && (
              <div className="sticky top-0 z-[100] border-b-2 border-amber-500 bg-amber-500 px-4 py-3 text-center text-sm font-bold leading-6 text-black print:hidden">
                ⚠ 链上校验暂时不可达（RPC 未返回），签名已暂停；恢复后自动解除。
                <div className="mt-1 break-all font-mono text-xs font-normal">{guardDetail}</div>
                <div className="mt-1 text-xs font-normal">
                  On-chain address check unreachable — signing is paused (fail-closed) and resumes automatically once the RPC answers.
                </div>
              </div>
            )}
            {guard === 'undeployed' && (
              <div className="sticky top-0 z-[100] border-b border-white/15 bg-[#1b1b22] px-4 py-2 text-center text-xs leading-5 text-white/75 print:hidden">
                {network.label} 上的 v1 合约尚未就绪（程序未部署或 config 未初始化），签名入口已关闭。
                <div className="mt-1 break-all font-mono text-[11px] text-white/45">{guardDetail}</div>
                <div className="mt-1 text-[11px] text-white/45">
                  The v1 program is not live on {network.label} yet — signing stays disabled until deployment is complete.
                </div>
              </div>
            )}
            {children}
          </WalletModalProvider>
        </WalletProvider>
      </ConnectionProvider>
    </NetworkContext.Provider>
  );
}
