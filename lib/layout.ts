// 链上账户布局的唯一出处（C6）。
//
// 所有「从账户字节里手读某个字段」的地方都必须引用这里的常量，不要再在调用点写裸数字。
// 来源：programs/fair-core/src/state.rs 的字段顺序 + Anchor 的 8 字节判别器前缀；
// SPL Mint 用官方布局；DBC 曲线池不在这里手读，一律交给 @meteora-ag/dynamic-bonding-curve-sdk 解码。
//
// 变更流程：改 state.rs → 重跑 node scripts/_audit-v1.mjs（22 条只读断言会逐条读回）→ 同步这里的偏移。

/** Anchor 账户判别器长度。所有结构体字段都从这里算起。 */
export const DISC = 8;

/** 全局 Config（PDA seeds = "config"）。 */
export const CONFIG_OFF = {
  admin: 8,
  pendingAdmin: 40,
  motherMint: 72,
  devBeneficiary: 104,
  opsOwner: 136,
  dividendAuthority: 168,
  burnVault: 200,
  dividendVault: 232,
  liqVault: 264,
  opsVault: 296,
  devVault: 328,
  motherCreatedAt: 360,
  devReleased: 368,
  tokenCount: 376,
  dividendOutstanding: 384,
  paused: 392,
  bump: 393,
  /** 回购执行人（config.ops，最终字段，追加在末尾）。 */
  ops: 394,
} as const;

/** 每个币一份 TokenConfig（PDA seeds = "token_config" + mint）。 */
export const TOKEN_CONFIG_OFF = {
  mint: 8,
  creator: 40,
  isMother: 72,
  name: 73,
  symbol: 105,
  uri: 115,
  exitMode: 315,
  exitProgram: 316,
  exitDataHash: 348,
  curvePool: 380,
  curveConfig: 412,
  pool: 444,
  position: 476,
  positionNft: 508,
  initAt: 540,
  migrated: 548,
  bump: 549,
} as const;

/** 分红轮（PDA seeds = "dividend_round" + round_id u64）。 */
export const DIVIDEND_ROUND_OFF = {
  id: 8,
  root: 16,
  totalLamports: 48,
  claimedLamports: 56,
  snapshotSlot: 64,
  createdAt: 72,
  closed: 80,
  bump: 81,
} as const;

/** 分红轮 PDA seeds 前缀（字节）与领取记录前缀。 */
export const SEED_DIVIDEND_ROUND = 'dividend_round';
export const SEED_DIVIDEND_CLAIM = 'dividend_claim';
export const SEED_CONFIG = 'config';
export const SEED_DIVIDEND_VAULT = 'dividend_vault';
export const SEED_OPS_VAULT = 'ops_vault';
export const SEED_LIQ_VAULT = 'liq_vault';

/** SPL / Token-2022 Mint：authority COption 占 4+32，supply 在 36，decimals 在 44。 */
export const MINT_OFF = {
  authorityOption: 4,
  authority: 8,
  supply: 36,
  decimals: 44,
} as const;
