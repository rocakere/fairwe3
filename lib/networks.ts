// 网络表：RPC 与合约地址必须成套切换，单换 RPC 会打到错程序上。
// 注意：这里必须用 process.env.NEXT_PUBLIC_XXX 的静态字面量写法。
// Next 只在构建时内联静态成员访问；写成 process.env[k] 动态索引，浏览器端会拿到空值，
// 导致 client 组件（navbar / launch）里的 rpc、programId、dbcConfig 全部退化到兜底值。
export type NetworkId = 'localnet' | 'devnet' | 'mainnet';

export type NetworkInfo = {
  id: NetworkId;
  label: string;
  rpc: string;
  /** 空字符串 = 该网络还没部署合约，页面会拦住发射。 */
  programId: string;
  statsPda: string;
  /** DBC partner config；空 = 不建曲线池，只建币。 */
  dbcConfig: string;
};

export const NETWORKS: Record<NetworkId, NetworkInfo> = {
  localnet: {
    id: 'localnet',
    label: 'Localhost',
    rpc: process.env.NEXT_PUBLIC_RPC_LOCALNET || 'http://127.0.0.1:8899',
    programId:
      process.env.NEXT_PUBLIC_PROGRAM_ID_LOCALNET ||
      process.env.NEXT_PUBLIC_PROGRAM_ID ||
      '3uvGiB1BshLcuLBtGk6bJceYGoYruPo3mxLs39tc4vGT',
    statsPda: process.env.NEXT_PUBLIC_STATS_LOCALNET || '5uaGmaVsmVFLytgpK9FeNfGMPTLM1Z4igVV6Wp3eDuG5',
    dbcConfig: process.env.NEXT_PUBLIC_DBC_CONFIG_LOCALNET || '',
  },
  devnet: {
    id: 'devnet',
    label: 'Devnet',
    // 公共 devnet RPC 限流饱和会让构建交易的读调用无限重试（页面卡"处理中"、不弹钱包）。
    // 兜底改用 Helius devnet（免费 key，仅 devnet 演练用）；主网仍走 env 专用 RPC。
    rpc: process.env.NEXT_PUBLIC_RPC_DEVNET || 'https://devnet.helius-rpc.com/?api-key=REDACTED',
    // Devnet 已重置为全新程序 ID（2026-12-01，三号 CcCALrx），与 localnet 不再同套；写成兜底值，
    // 避免 Vercel 变量没生效时页面误判"该网络还没部署合约"而拦住发射。
    programId:
      process.env.NEXT_PUBLIC_PROGRAM_ID_DEVNET ||
      'CcCALrx4pQTRBLAjssUXYrDV65qiyU7kZFLyJm7HGkdC',
    statsPda:
      process.env.NEXT_PUBLIC_STATS_DEVNET ||
      '3NH4AGNRYFFM2gXifrujSRU51Sm9NywPDMqwJCGRrLja',
    // Devnet 的曲线参数表是公开信息，写成兜底值可以避免"变量没配好就发不出曲线池"这个坑。
    // 小额演练配置：毕业阈值 2 SOL；该 config 即合约 launch_dbc_config，bind_token_curve 强制校验，
    // 前端建池必须用它（base58 大小写敏感，末尾是小写 k）。
    dbcConfig:
      process.env.NEXT_PUBLIC_DBC_CONFIG_DEVNET ||
      process.env.NEXT_PUBLIC_DBC_CONFIG ||
      'DX6h7GhU6MZDALX34PgoAmPCnZeiqctEPk51Ca243Sjv',
  },
  mainnet: {
    id: 'mainnet',
    label: 'Mainnet',
    rpc: process.env.NEXT_PUBLIC_RPC_MAINNET || 'https://api.mainnet-beta.solana.com',
    programId: process.env.NEXT_PUBLIC_PROGRAM_ID_MAINNET || '',
    statsPda: process.env.NEXT_PUBLIC_STATS_MAINNET || '',
    dbcConfig: process.env.NEXT_PUBLIC_DBC_CONFIG_MAINNET || '',
  },
};

// 本地链已隐藏：下拉只暴露 Devnet 与 Mainnet（localnet 配置保留供开发期直连，但不出现在 UI）
export const NETWORK_ORDER: NetworkId[] = ['devnet', 'mainnet'];

export const DEFAULT_NETWORK: NetworkId = (() => {
  const v = process.env.NEXT_PUBLIC_DEFAULT_NETWORK as NetworkId;
  return NETWORK_ORDER.includes(v) ? v : 'devnet';
})();

export const isNetworkId = (v: string): v is NetworkId => NETWORK_ORDER.includes(v as NetworkId);

export const getNetwork = (id: NetworkId): NetworkInfo => NETWORKS[id];
