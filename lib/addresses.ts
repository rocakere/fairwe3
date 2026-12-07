// 部署后把真实地址填进来，首页「资金透明」区块会直接展示；留空则显示 TBA。
// 五号世界（2026-12-07，481b8pBn）的五路 vault PDA。
export const VAULTS = {
  dividend: 'HKeFpQgUtbqXFM8Sk2gapWRRNdNApRYCLppVhBFLSHeh',
  ops: '7YEYPC1jtQ1F8FHuQByTRpqDjzXD8gmPxxk81YRzSKHV',
};

// 统计账户（PlatformStats：已发币数量 + 累计募集 lamports）。
// 默认值是 devnet 五号程序（481b8pBn）的 ID 与统计 PDA；切换到主网时用环境变量覆盖。
export const PROGRAM_ID =
  process.env.NEXT_PUBLIC_PROGRAM_ID || '481b8pBnm5wf3Zsku11LFW7SeSw5dnigE5oFYjMv69PY';
export const STATS_PDA =
  process.env.NEXT_PUBLIC_STATS_PDA || '5sWRLAoBSg8CmrtRCfV4ehXXSWvtiu8zDKJRrLALD4dX';

// 母币（FAIR）mint。首页状态卡优先用 /api/pools 返回的实时母币 mint，
// 读不到时退回这个常量；两者都没有就显示占位，不编地址。
export const FAIR_MINT = process.env.NEXT_PUBLIC_FAIR_MINT || '';

// 前端连的 RPC。生产换成自己的 Helius 端点。
export const RPC_ENDPOINT = process.env.SOLANA_RPC_DEVNET || '';

// DBC（Meteora 动态曲线）的 partner config：建池与首次买入都由它派生。
// 留空则发币只建 mint、跳过建池与首次买入（本地集群就是这样跑 UI 的）。
// 五号世界：子币表 G11Ckk…（= 合约 launch_dbc_config），母币表 Hrmv2rk…（见 networks.ts）。
export const DBC_CONFIG = process.env.NEXT_PUBLIC_DBC_CONFIG || 'G11CkkSzLYWDCdcwDUyfcUYHLKShciCdTms46t4W44bz';

