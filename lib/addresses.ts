// 部署后把真实地址填进来，首页「资金透明」区块会直接展示；留空则显示 TBA。
export const VAULTS = {
  dividend: '5PgNUkN57KyDq1fMWqv6yhYRnZqSCsMXmEYQJG2AXQZD',
  ops: 'AZrWmh8wPp3ioHvkgqWMTLU9bZ2XDuGHnLdtsgnN4HAJ',
};

// 统计账户（PlatformStats：已发币数量 + 累计募集 lamports）。
// 默认值是 devnet 三号程序（CcCALrx）的 ID 与统计 PDA；切换到主网时用环境变量覆盖。
export const PROGRAM_ID =
  process.env.NEXT_PUBLIC_PROGRAM_ID || 'CcCALrx4pQTRBLAjssUXYrDV65qiyU7kZFLyJm7HGkdC';
export const STATS_PDA =
  process.env.NEXT_PUBLIC_STATS_PDA || '3NH4AGNRYFFM2gXifrujSRU51Sm9NywPDMqwJCGRrLja';

// 母币（FAIR）mint。首页状态卡优先用 /api/pools 返回的实时母币 mint，
// 读不到时退回这个常量；两者都没有就显示占位，不编地址。
export const FAIR_MINT = process.env.NEXT_PUBLIC_FAIR_MINT || '';

// 前端连的 RPC。生产换成自己的 Helius 端点。
export const RPC_ENDPOINT = process.env.SOLANA_RPC_DEVNET || '';

// DBC（Meteora 动态曲线）的 partner config：建池与首次买入都由它派生。
// 留空则发币只建 mint、跳过建池与首次买入（本地集群就是这样跑 UI 的）。
export const DBC_CONFIG = process.env.NEXT_PUBLIC_DBC_CONFIG || 'DX6h7GhU6MZDALX34PgoAmPCnZeiqctEPk51Ca243Sjv';

