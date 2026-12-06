// 网络表：RPC 与合约地址必须成套切换，单换 RPC 会打到错程序上。
// RPC 统一读服务端 env：SOLANA_RPC_DEVNET / SOLANA_RPC_MAINNET / SOLANA_RPC_LOCALNET。
// 浏览器端不直连 RPC，一律走同源 /api/rpc?net= 代理（服务端运行时读 env，改值免重部署），
// 见 rpcEndpointFor()。故 rpc 字段仅供服务端路由使用，客户端 bundle 里为空属正常。
export type NetworkId = 'localnet' | 'devnet' | 'mainnet';

export type NetworkInfo = {
  id: NetworkId;
  label: string;
  rpc: string;
  /** 空字符串 = 该网络还没部署合约，页面会拦住发射。 */
  programId: string;
  statsPda: string;
  /** DBC partner config（子币）；空 = 不建曲线池，只建币。 */
  dbcConfig: string;
  /** DBC partner config（母币 FAIR）。与 dbcConfig 分离：母币池挂这张，子币池挂 dbcConfig。
   *  /api/pools 需两张合并查询，否则切到子币 config 会丢母币。devnet 暂母子同表（去重）。 */
  motherDbcConfig: string;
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
    statsPda: process.env.NEXT_PUBLIC_STATS_LOCALNET || '5uaGmaVsmVFLytgpK9FeNfGMPTLM1Z4igVV6Wp3eDuG5',
    dbcConfig: process.env.NEXT_PUBLIC_DBC_CONFIG_LOCALNET || '79CzKzFedEn5bK5t2BNHm6xNrZo21bg5PpwswrspEk21',
    motherDbcConfig: process.env.NEXT_PUBLIC_DBC_MOTHER_CONFIG_LOCALNET || 'AEPmsk2LY9JBT9rFvUGvyJrs226ASfcpyCcytnbBrAHB',
  },
  devnet: {
    id: 'devnet',
    label: 'Devnet',
    rpc: process.env.SOLANA_RPC_DEVNET || '',
    // Devnet 已重置为全新程序 ID（2026-12-06，四号 9CV11M），与 localnet 不再同套；写成兜底值，
    // 避免 Vercel 变量没生效时页面误判"该网络还没部署合约"而拦住发射。
    programId:
      process.env.NEXT_PUBLIC_PROGRAM_ID_DEVNET ||
      '9CV11MupjwxtFfgm5tF47XR85eBRoceBSJvTFSeXEy5j',
    statsPda:
      process.env.NEXT_PUBLIC_STATS_DEVNET ||
      'EErkZ9CGffZ3t9YUoTVm18diWYgZBhR13WS2ZT7HyeVs',
    // Devnet 的曲线参数表是公开信息，写成兜底值可以避免"变量没配好就发不出曲线池"这个坑。
    // 四号世界锁版：子币 70/30/0、阈值 400 SOL；该 config 即合约 launch_dbc_config，
    // bind_token_curve 强制校验，前端建池必须用它（base58 大小写敏感）。
    dbcConfig:
      process.env.NEXT_PUBLIC_DBC_CONFIG_DEVNET ||
      process.env.NEXT_PUBLIC_DBC_CONFIG ||
      '8sac74fsZ8P5aW3893noCdubbvyfrwftTBt13xWxg3zt',
    motherDbcConfig:
      process.env.NEXT_PUBLIC_DBC_MOTHER_CONFIG_DEVNET ||
      process.env.NEXT_PUBLIC_DBC_CONFIG_DEVNET ||
      process.env.NEXT_PUBLIC_DBC_CONFIG ||
      '7xbMSVc89w216pmn5h9cyfgEnVRBzuWoiVQm6j4MkKHq',
  },
  mainnet: {
    id: 'mainnet',
    label: 'Mainnet',
    rpc: process.env.SOLANA_RPC_MAINNET || '',
    programId: process.env.NEXT_PUBLIC_PROGRAM_ID_MAINNET || '',
    statsPda: process.env.NEXT_PUBLIC_STATS_MAINNET || '',
    dbcConfig: process.env.NEXT_PUBLIC_DBC_CONFIG_MAINNET || '',
    motherDbcConfig: process.env.NEXT_PUBLIC_DBC_MOTHER_CONFIG_MAINNET || '',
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

/**
 * 服务端 RPC 解析：优先 Helius key env（HELIUS_DEVNET_KEY / HELIUS_MAINNET_KEY / HELIUS_API_KEY），
 * 自动拼成对应集群 URL；无 key 时回退 SOLANA_RPC_<NET> / SOLANA_RPC（公共）。
 */
export function serverRpcFor(id: NetworkId): string {
  const net = id.toUpperCase();
  if (net === 'DEVNET' || net === 'MAINNET') {
    const key = process.env[`HELIUS_${net}_KEY`] || process.env.HELIUS_API_KEY || '';
    if (key) return `https://${net === 'MAINNET' ? 'mainnet' : 'devnet'}.helius-rpc.com/?api-key=${key}`;
  }
  return process.env[`SOLANA_RPC_${net}`] || process.env.SOLANA_RPC || '';
}

/**
 * 统一 RPC 入口：
 * - 浏览器：同源代理 /api/rpc?net=<id>（服务端运行时读 env，改 env 免重部署）
 * - 服务端（SSR / API 路由）：serverRpcFor（Helius key 优先，公共兜底）
 */
export function rpcEndpointFor(net: NetworkInfo): string {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/api/rpc?net=${net.id}`;
  }
  const url = serverRpcFor(net.id) || net.rpc;
  // 预渲染（SSG）阶段 env 可能未注入，而 web3 Connection 构造器要求合法 URL，
  // 故给一个仅占位的 localnet 地址（不会真正发请求）；运行时客户端走代理、服务端 API 显式校验 env。
  return url || 'http://127.0.0.1:8899';
}
