// 部署后把真实地址填进来，首页「资金透明」区块会直接展示；留空则显示 TBA。
// 六号世界（2026-12-09，fairMPLfy）的金库 PDA，全部由 [seed] 现场推导、与合约一一对应。
export const VAULTS = {
  burn: '6rrxkkKsSLsf6eSYm5zKafkADEvDbmEzE7dKHLDfb1td',
  dividend: '9AteTNAJcqKdNLe36gFFHUZa1obtNicX5JZrGo2WXvZr',
  liq: 'B4uCEmmzPmaMm2ChHjEcprPCFE1jwGPsxhxg91EthKFc',
  ops: 'CYyrC4z1UdWELLp93FLZ6dSJNFbnDQypv2qrvUaMT8tJ',
  dev: 'D4TodMoNYJkdT3bsyuph9zUBtobeUaWja9eDpbpJnp6J',
};

// 统计账户（PlatformStats：已发币数量 + 累计募集 lamports）。
// 默认值是 devnet 五号程序（481b8pBn）的 ID 与统计 PDA；切换到主网时用环境变量覆盖。
export const PROGRAM_ID =
  process.env.NEXT_PUBLIC_PROGRAM_ID || 'fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f';
// v1 没有独立 stats 账户（统计从 /api/pools 聚合），保留空串以兼容旧调用点。
export const STATS_PDA = process.env.NEXT_PUBLIC_STATS_PDA || '';

// 母币（FAIR）mint。首页状态卡优先用 /api/pools 返回的实时母币 mint，
// 读不到时退回这个常量；两者都没有就显示占位，不编地址。
export const FAIR_MINT = process.env.NEXT_PUBLIC_FAIR_MINT || '';

// 前端连的 RPC。生产换成自己的 Helius 端点。
export const RPC_ENDPOINT = process.env.SOLANA_RPC_DEVNET || '';

// DBC（Meteora 动态曲线）的 partner config：建池与首次买入都由它派生。
// 留空则发币只建 mint、跳过建池与首次买入（本地集群就是这样跑 UI 的）。
// 六号世界：子币表 CSYNvL…，母币表 2Uatp…（见 networks.ts）。
export const DBC_CONFIG = process.env.NEXT_PUBLIC_DBC_CONFIG || 'CSYNvL2FJWmkkZVGFz9qGpubjUyFnQJAzXBWVcWG8Chj';

