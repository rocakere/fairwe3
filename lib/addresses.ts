// 部署后把真实地址填进来，首页「资金透明」区块会直接展示；留空则显示 TBA。
export const VAULTS = {
  dividend: 'BBjgGFw2SZ4ehh33odFvEusw4snyi5YDW8wkv8Qzk1qT',
  ops: 'pfAm4zoAMJ9S4FCFUVMqQcQD417MAevhmfNs4eE8Gbh',
};

// 统计账户（PlatformStats：已发币数量 + 累计募集 lamports）。
// 默认值是 devnet 四号程序（9CV11M）的 ID 与统计 PDA；切换到主网时用环境变量覆盖。
export const PROGRAM_ID =
  process.env.NEXT_PUBLIC_PROGRAM_ID || '9CV11MupjwxtFfgm5tF47XR85eBRoceBSJvTFSeXEy5j';
export const STATS_PDA =
  process.env.NEXT_PUBLIC_STATS_PDA || 'EErkZ9CGffZ3t9YUoTVm18diWYgZBhR13WS2ZT7HyeVs';

// 母币（FAIR）mint。首页状态卡优先用 /api/pools 返回的实时母币 mint，
// 读不到时退回这个常量；两者都没有就显示占位，不编地址。
export const FAIR_MINT = process.env.NEXT_PUBLIC_FAIR_MINT || '';

// 前端连的 RPC。生产换成自己的 Helius 端点。
export const RPC_ENDPOINT = process.env.SOLANA_RPC_DEVNET || '';

// DBC（Meteora 动态曲线）的 partner config：建池与首次买入都由它派生。
// 留空则发币只建 mint、跳过建池与首次买入（本地集群就是这样跑 UI 的）。
export const DBC_CONFIG = process.env.NEXT_PUBLIC_DBC_CONFIG || '8sac74fsZ8P5aW3893noCdubbvyfrwftTBt13xWxg3zt';

