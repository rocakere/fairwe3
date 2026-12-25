//
//

export const DISC = 8;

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
  ops: 394,
} as const;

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

export const SEED_DIVIDEND_ROUND = 'dividend_round';
export const SEED_DIVIDEND_CLAIM = 'dividend_claim';
export const SEED_CONFIG = 'config';
export const SEED_DIVIDEND_VAULT = 'dividend_vault';
export const SEED_OPS_VAULT = 'ops_vault';
export const SEED_LIQ_VAULT = 'liq_vault';

export const MINT_OFF = {
  authorityOption: 4,
  authority: 8,
  supply: 36,
  decimals: 44,
} as const;
