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
  /** 毕业迁移用的 cp-amm 配置（= allow_damm 登记的那张 migration_config）。
   *  迁移目标池地址是 [b"pool", 这张 config, 本币, WSOL] 四段派生，少了它派出来的地址
   *  永远对不上真池——官网就会把毕业币判成「没有池」。留空 = 无法校验规范池地址。 */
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
    statsPda: process.env.NEXT_PUBLIC_STATS_LOCALNET || '5uaGmaVsmVFLytgpK9FeNfGMPTLM1Z4igVV6Wp3eDuG5',
    dbcConfig: process.env.NEXT_PUBLIC_DBC_CONFIG_LOCALNET || '79CzKzFedEn5bK5t2BNHm6xNrZo21bg5PpwswrspEk21',
    motherDbcConfig: process.env.NEXT_PUBLIC_DBC_MOTHER_CONFIG_LOCALNET || 'AEPmsk2LY9JBT9rFvUGvyJrs226ASfcpyCcytnbBrAHB',
    // 本地链的 cp-amm 迁移配置每轮重建都不同，一律由 env 给；留空时官网不做规范池地址校验。
    dammConfig: process.env.NEXT_PUBLIC_DAMM_CONFIG_LOCALNET || '',
  },
  devnet: {
    id: 'devnet',
    label: 'Devnet',
    rpc: process.env.SOLANA_RPC_DEVNET || '',
    // Devnet 已切到六号世界（2026-12-09，fairMPLfy）；五号 481b8pBn 及更早的世界全部作废。
    programId:
      process.env.NEXT_PUBLIC_PROGRAM_ID_DEVNET ||
      'fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f',
    // v1 没有独立的 stats 账户：发币数在 config.token_count 上，统计走 /api/stats + /api/pools 聚合。
    // 这里**故意不读 NEXT_PUBLIC_STATS_DEVNET**：旧世界的 stats PDA（5sWRLAoB…）留在环境变量里
    // 会让 chain-guard 拿新 program 推导出的 PDA 去比对、直接红条停签名，也会让统计读到死账户。
    statsPda: '',
    // 六号世界锁版：子币 70/30/0、母币 65/30/5、阈值整数 400 SOL。两张表母子分离：
    // dbcConfig 是子币表；motherDbcConfig 是母币 FAIR 专用表。
    dbcConfig:
      process.env.NEXT_PUBLIC_DBC_CONFIG_DEVNET ||
      'CSYNvL2FJWmkkZVGFz9qGpubjUyFnQJAzXBWVcWG8Chj',
    motherDbcConfig:
      process.env.NEXT_PUBLIC_DBC_MOTHER_CONFIG_DEVNET ||
      '2Uatppyvad9H5BJRHMfQZygoXqFNBnAwmHW6VyY2pF4R',
    // devnet 的 cp-amm 迁移配置：bootstrap-mother 的 DAMM_CONFIG 与 allow_damm 登记的就是这张。
    dammConfig:
      process.env.NEXT_PUBLIC_DAMM_CONFIG_DEVNET || 'A8gMrEPJkacWkcb3DGwtJwTe16HktSEfvwtuDh2MCtck',
  },
  mainnet: {
    id: 'mainnet',
    label: 'Mainnet',
    rpc: process.env.SOLANA_RPC_MAINNET || '',
    // 2026-12-17 主网部署完成：Program ID 与两张 DBC 配置表均已上链并核验。
    // 仍允许 env 覆盖；未配置或为空时使用这组已核验的主网默认值。
    programId:
      process.env.NEXT_PUBLIC_PROGRAM_ID_MAINNET ||
      'fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f',
    statsPda: process.env.NEXT_PUBLIC_STATS_MAINNET || '',
    // 子表 70/30/0（J51P…）；母表 65/30/5（Ek74…）；均 400 SOL / 150 bps / creatorTradingFee 100。
    dbcConfig:
      process.env.NEXT_PUBLIC_DBC_CONFIG_MAINNET ||
      'J51PsvNF6sn53JrCMMCkJWUXbJNGaEc4zFceJZtHfsgd',
    motherDbcConfig:
      process.env.NEXT_PUBLIC_DBC_MOTHER_CONFIG_MAINNET ||
      'Ek74sG6k3dG6byFGB8H16az2MP5yqr8F6hmXQAtNLqwv',
    // 主网 cp-amm 迁移配置（= allow_damm 登记的那张 migration_config）。
    dammConfig:
      process.env.NEXT_PUBLIC_DAMM_CONFIG_MAINNET ||
      'A8gMrEPJkacWkcb3DGwtJwTe16HktSEfvwtuDh2MCtck',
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
