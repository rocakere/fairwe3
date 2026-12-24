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

// v2：主网上线后换键。旧键 flp.network 里存的是「最后一次点的是 devnet」，
// 那会让配好主网的站点在部分浏览器上一直回落 devnet；换键等于一次性作废旧选择。
const STORAGE_KEY = 'flp.network.v2';

type NetworkContextValue = {
  network: NetworkInfo;
  setNetwork: (id: NetworkId) => void;
  /** 地址自校验（第 2 层）：tampered 时签名入口必须停交互 */
  guard: GuardState;
  guardDetail: string;
};

const NetworkContext = createContext<NetworkContextValue | null>(null);

/** 当前网络（RPC 与合约地址成套切换）。 */
export function useNetwork() {
  const ctx = useContext(NetworkContext);
  if (!ctx) throw new Error('useNetwork must be used inside SolanaProvider');
  return ctx;
}

export function SolanaProvider({ children }: { children: ReactNode }) {
  const [netId, setNetId] = useState<NetworkId>(DEFAULT_NETWORK);

  // 记住上次选择；首屏先按默认网络连，读到 localStorage 再切，避免 SSR 不一致
  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) || '';
    if (isNetworkId(saved)) queueMicrotask(() => setNetId(saved));
  }, []);

  const setNetwork = useCallback((id: NetworkId) => {
    setNetId(id);
    try {
      window.localStorage.setItem(STORAGE_KEY, id);
    } catch {
      /* 隐私模式下 localStorage 可能不可用，忽略 */
    }
  }, []);

  const network = useMemo(() => getNetwork(netId), [netId]);

  // 第 2 层：每次切网都现场推导 PDA 并回链比对；tampered = 红条 + 停交互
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

  // 只保留真正装了插件的旧版适配器，未安装的不列出来，避免点击后抛 WalletNotReadyError
  const legacyWallets = useMemo(() => {
    const candidates = [new PhantomWalletAdapter(), new SolflareWalletAdapter()];
    return candidates.filter(
      (w) => String((w as unknown as { readyState: string }).readyState) === 'Installed'
    );
  }, []);

  // 自动发现浏览器里所有 Wallet Standard 钱包（Phantom / OKX / Backpack / Solflare 等）
  // 同名钱包会自动去重，优先使用 Standard 版本
  const standardWallets = useStandardWalletAdapters(legacyWallets);

  // 手机浏览器里没有插件，靠 Mobile Wallet Adapter 唤起 Phantom/Solflare App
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
        /* 手机上没装钱包 App 就静默跳过 */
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
      {/* key 让连接跟着网络整体重建，避免旧连接残留；
          devnet 走同源 RPC 代理（/api/rpc → Helius），绕开浏览器端限流/网络问题；
          SSR 预渲染时 window 不存在，回退 Helius 直连（绝对 URL） */}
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
            {/* fail-closed 的可见部分（第六轮 P1-12）：RPC 不可达时也停签名，且必须让人看见原因，
                否则用户只会觉得「按钮没反应」 */}
            {guard === 'unreachable' && (
              <div className="sticky top-0 z-[100] border-b-2 border-amber-500 bg-amber-500 px-4 py-3 text-center text-sm font-bold leading-6 text-black print:hidden">
                ⚠ 链上校验暂时不可达（RPC 未返回），签名已暂停；恢复后自动解除。
                <div className="mt-1 break-all font-mono text-xs font-normal">{guardDetail}</div>
                <div className="mt-1 text-xs font-normal">
                  On-chain address check unreachable — signing is paused (fail-closed) and resumes automatically once the RPC answers.
                </div>
              </div>
            )}
            {/* 合约未就绪（程序不存在 / config 未初始化）：不是篡改，但签名同样关闭。
                以前这里什么都不显示，用户只会看到按钮点了没反应；红条又会把「还没上线」说成「被劫持」。 */}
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
