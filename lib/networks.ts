export type NetworkId = 'localnet' | 'devnet' | 'mainnet';

export type NetworkInfo = {
  id: NetworkId;
  label: string;
  rpc: string;
  programId: string;
  motherMint: string;
  statsPda: string;
  dbcConfig: string;
  motherDbcConfig: string;
  dammConfig: string;
};

export const NETWORKS: Record<NetworkId, NetworkInfo> = {
  localnet: {
    id: 'localnet',
    label: 'Localhost',
    rpc: process.env.SOLANA_RPC_LOCALNET || '',
    programId:
      process.env.NEXT_PUBLIC_PROGRAM_ID_LOCALNET ||
      process.env.NEXT_PUBLIC_PROGRAM_ID ||
      '3uvGiB1BshLcuLBtGk6bJceYGoYruPo3mxLs39tc4vGT',
    motherMint: process.env.NEXT_PUBLIC_FAIR_MINT_LOCALNET || '',
    statsPda: process.env.NEXT_PUBLIC_STATS_LOCALNET || '5uaGmaVsmVFLytgpK9FeNfGMPTLM1Z4igVV6Wp3eDuG5',
    dbcConfig: process.env.NEXT_PUBLIC_DBC_CONFIG_LOCALNET || '79CzKzFedEn5bK5t2BNHm6xNrZo21bg5PpwswrspEk21',
    motherDbcConfig: process.env.NEXT_PUBLIC_DBC_MOTHER_CONFIG_LOCALNET || 'AEPmsk2LY9JBT9rFvUGvyJrs226ASfcpyCcytnbBrAHB',
    dammConfig: process.env.NEXT_PUBLIC_DAMM_CONFIG_LOCALNET || '',
  },
  devnet: {
    id: 'devnet',
    label: 'Devnet',
    rpc: process.env.SOLANA_RPC_DEVNET || '',
    programId:
      process.env.NEXT_PUBLIC_PROGRAM_ID_DEVNET ||
      'fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f',
    motherMint: process.env.NEXT_PUBLIC_FAIR_MINT_DEVNET || 'BR9VyXbLpBWc4HY4JBkmtnJK7u9M2s6E5nqhVcN1fair',
    statsPda: '',
    dbcConfig:
      process.env.NEXT_PUBLIC_DBC_CONFIG_DEVNET ||
      'CSYNvL2FJWmkkZVGFz9qGpubjUyFnQJAzXBWVcWG8Chj',
    motherDbcConfig:
      process.env.NEXT_PUBLIC_DBC_MOTHER_CONFIG_DEVNET ||
      '2Uatppyvad9H5BJRHMfQZygoXqFNBnAwmHW6VyY2pF4R',
    dammConfig:
      process.env.NEXT_PUBLIC_DAMM_CONFIG_DEVNET || 'A8gMrEPJkacWkcb3DGwtJwTe16HktSEfvwtuDh2MCtck',
  },
  mainnet: {
    id: 'mainnet',
    label: 'Mainnet',
    rpc: process.env.SOLANA_RPC_MAINNET || '',
    programId:
      process.env.NEXT_PUBLIC_PROGRAM_ID_MAINNET ||
      'fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f',
    motherMint: process.env.NEXT_PUBLIC_FAIR_MINT_MAINNET || '',
    statsPda: process.env.NEXT_PUBLIC_STATS_MAINNET || '',
    dbcConfig: process.env.NEXT_PUBLIC_DBC_CONFIG_MAINNET || '',
    motherDbcConfig: process.env.NEXT_PUBLIC_DBC_MOTHER_CONFIG_MAINNET || '',
    dammConfig: process.env.NEXT_PUBLIC_DAMM_CONFIG_MAINNET || '',
  },
};

// Only mainnet is user-selectable in production. Devnet stays fully defined in
// NETWORKS below and is re-enabled by adding 'devnet' back to this array — one
// line, no other code changes. isNetworkId() is derived from this list, so a
// stale 'devnet' in localStorage is ignored and every /api/*?net=devnet call
// falls back to DEFAULT_NETWORK.
export const NETWORK_ORDER: NetworkId[] = ['mainnet'];

export const DEFAULT_NETWORK: NetworkId = (() => {
  const v = (process.env.NEXT_PUBLIC_DEFAULT_NETWORK || '').trim().toLowerCase();
  if (v === 'devnet' || v === 'localnet') return v as NetworkId;
  return 'mainnet';
})();

export const isNetworkId = (v: string): v is NetworkId => NETWORK_ORDER.includes(v as NetworkId);

export const getNetwork = (id: NetworkId): NetworkInfo => NETWORKS[id];

export function serverRpcFor(id: NetworkId): string {
  const net = id.toUpperCase();
  if (net === 'DEVNET' || net === 'MAINNET') {
    const key = process.env[`HELIUS_${net}_KEY`] || process.env.HELIUS_API_KEY || '';
    if (key) return `https://${net === 'MAINNET' ? 'mainnet' : 'devnet'}.helius-rpc.com/?api-key=${key}`;
  }
  return process.env[`SOLANA_RPC_${net}`] || process.env.SOLANA_RPC || '';
}

export function rpcEndpointFor(net: NetworkInfo): string {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/api/rpc?net=${net.id}`;
  }
  const url = serverRpcFor(net.id) || net.rpc;
  return url || 'http://127.0.0.1:8899';
}
