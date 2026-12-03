// 首页「构建与集成于」生态条 + 页脚外链的唯一来源。
// 只放真实存在关系的项目：Solana（链）、Meteora（DBC / DAMM v2）、Jito（bundle）、
// Squads（运营多签）、Phantom（钱包）、Solscan（浏览器）、Jupiter（报价源）。
// 措辞用「Built & integrated with」，不写「合作伙伴」，避免被理解为背书。
export type EcoLink = { name: string; href: string };

export const ECOSYSTEM: EcoLink[] = [
  { name: 'Solana', href: 'https://solana.com' },
  { name: 'Jupiter', href: 'https://jup.ag' },
  { name: 'Meteora', href: 'https://meteora.ag' },
  { name: 'Jito', href: 'https://www.jito.network' },
  { name: 'Squads', href: 'https://squads.so' },
  { name: 'Phantom', href: 'https://phantom.app' },
  { name: 'Solscan', href: 'https://solscan.io' },
];

export const TOOLS: EcoLink[] = [
  { name: 'DexScreener', href: 'https://dexscreener.com' },
  { name: 'Birdeye', href: 'https://birdeye.so' },
  { name: 'Arweave', href: 'https://arweave.net' },
];
