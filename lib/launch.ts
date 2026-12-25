//
//
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import { TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
import { createHash } from 'crypto';

const WSOL_MINT = new PublicKey('So11111111111111111111111111111111111111112');
const DBC_PROGRAM_ID = new PublicKey('dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN');
const ALLOWED_EXIT_SEED = Buffer.from('allowed_exit');
const CURVE_DBC_CONFIG_OFF = 40;
const CURVE_ACTIVE_OFF = 104;
const CFG_MOTHER_MINT_OFF = 72;
const CFG_OPS_VAULT_OFF = 296;
const CFG_PAUSED_OFF = 392;

export function sanitizeMeta(meta: { name: string; symbol: string; uri: string }) {
  const clean = (s: string) =>
    s
      .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
      .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const name = clean(meta.name);
  const symbol = clean(meta.symbol);
  const uri = clean(meta.uri);
  const limit = (label: string, v: string, max: number) => {
    if (!v) throw new Error(`${label}不能为空`);
    if (Buffer.from(v, 'utf8').length > max) throw new Error(`${label}超过 ${max} 字节上限（当前 ${Buffer.from(v, 'utf8').length}）`);
  };
  limit('币名', name, 32);
  limit('代号', symbol, 10);
  limit('metadata 地址', uri, 200);
  if (!/^(https?:\/\/|ipfs:\/\/|ar:\/\/)/i.test(uri)) throw new Error('metadata 地址必须以 http(s)://、ipfs:// 或 ar:// 开头');
  return { name, symbol, uri };
}

export const LAUNCH_DECIMALS = 6;
export const LAUNCH_SUPPLY = 1_000_000_000;
export const LAUNCH_FEE_LAMPORTS = 10_000_000;

const ixDisc = (name: string) =>
  Buffer.from(createHash('sha256').update(`global:${name}`).digest().subarray(0, 8));

export type ExitMode = 0 | 1 | 2;

export type LaunchParams = {
  name: string;
  symbol: string;
  uri: string;
  exitMode: ExitMode;
  exitProgram?: string;
  exitDataHash?: number[];
  devBuySol?: number;
  mintLease: { secret: number[]; leaseId: string };
  programId: string;
  dbcConfig: string;
  onStep?: (step: LaunchStep) => void;
};

export type LaunchStep = 'pool' | 'register';

export type LaunchResult = {
  mint: string;
  signature: string;
  tokenConfig: string;
  pool?: string;
  buySignature?: string;
};

export async function launchToken(
  connection: Connection,
  payer: PublicKey,
  signTransaction: (tx: Transaction) => Promise<Transaction>,
  params: LaunchParams,
): Promise<LaunchResult> {
  const programId = new PublicKey(params.programId);
  const mintKp = Keypair.fromSecretKey(Uint8Array.from(params.mintLease.secret));
  if (!mintKp.publicKey.toBase58().endsWith('fair')) throw new Error('mint 后缀校验失败');
  if (!params.dbcConfig) throw new Error('未配置 DBC partner config，版本1 无法发币（mint 必须由曲线程序创建）');
  if (params.exitMode === 2 && !params.exitProgram) throw new Error('第三出口缺少目标账户');

  const meta = sanitizeMeta({ name: params.name, symbol: params.symbol, uri: params.uri });

  const dbcConfig = new PublicKey(params.dbcConfig);
  const [config] = PublicKey.findProgramAddressSync([Buffer.from('config')], programId);
  const [tokenConfig] = PublicKey.findProgramAddressSync(
    [Buffer.from('token_config'), mintKp.publicKey.toBuffer()],
    programId,
  );
  const [launchReceipt] = PublicKey.findProgramAddressSync(
    [Buffer.from('launch_receipt'), mintKp.publicKey.toBuffer()],
    programId,
  );
  const [allowedCurve] = PublicKey.findProgramAddressSync(
    [Buffer.from('allowed_curve'), DBC_PROGRAM_ID.toBuffer(), dbcConfig.toBuffer()],
    programId,
  );
  const [opsVault] = PublicKey.findProgramAddressSync([Buffer.from('ops_vault')], programId);

  const cfgInfo = await connection.getAccountInfo(config, 'confirmed');
  if (!cfgInfo) throw new Error(`当前网络缺少本程序的 config（RPC 或 programId 选错了？）：${config.toBase58()}`);
  if (!cfgInfo.owner.equals(programId)) throw new Error('config owner 不是本程序，拒绝发币');
  if (cfgInfo.data.length < CFG_PAUSED_OFF + 1) throw new Error('config 账户数据长度异常，拒绝发币');
  if (cfgInfo.data[CFG_PAUSED_OFF] !== 0) throw new Error('协议处于暂停状态（config.paused），暂不能发新币');
  const motherMint = new PublicKey(cfgInfo.data.subarray(CFG_MOTHER_MINT_OFF, CFG_MOTHER_MINT_OFF + 32));
  if (motherMint.equals(PublicKey.default)) throw new Error('母币尚未铸出（config.mother_mint 为空），此时不能发子币');
  const registeredOpsVault = new PublicKey(cfgInfo.data.subarray(CFG_OPS_VAULT_OFF, CFG_OPS_VAULT_OFF + 32));
  if (!registeredOpsVault.equals(opsVault)) {
    throw new Error(`运营金库与 config 登记不一致：页面派生 ${opsVault.toBase58()} / config 登记 ${registeredOpsVault.toBase58()}`);
  }
  const opsVaultInfo = await connection.getAccountInfo(opsVault, 'confirmed');
  if (opsVaultInfo && (!opsVaultInfo.owner.equals(SystemProgram.programId) || opsVaultInfo.data.length !== 0)) {
    throw new Error('运营金库地址被非系统账户占用，拒绝发币');
  }

  const curveAllowed = await connection.getAccountInfo(allowedCurve, 'confirmed');
  if (!curveAllowed) {
    throw new Error('这张子币曲线表尚未在程序里登记 allow_curve：请先用 admin 跑 scripts/allow-child-curve.mjs，再发币');
  }
  if (!curveAllowed.owner.equals(programId)) throw new Error('曲线白名单账户 owner 不是本程序，拒绝发币');
  if (curveAllowed.data.length < CURVE_ACTIVE_OFF + 1) throw new Error('曲线白名单账户数据长度异常，拒绝发币');
  if (curveAllowed.data[CURVE_ACTIVE_OFF] !== 1) {
    throw new Error('这张曲线表已被 admin 停用（AllowedCurve.active=false），不能用于新发币');
  }
  const curveCfg = new PublicKey(curveAllowed.data.subarray(CURVE_DBC_CONFIG_OFF, CURVE_DBC_CONFIG_OFF + 32));
  if (!curveCfg.equals(dbcConfig)) throw new Error('曲线白名单登记的 config 与所选曲线表不一致');

  const existing = await connection.getAccountInfo(tokenConfig, 'confirmed');
  if (existing) {
    return {
      mint: mintKp.publicKey.toBase58(),
      signature: '',
      tokenConfig: tokenConfig.toBase58(),
      pool: dbcPoolAddress(dbcConfig, mintKp.publicKey).toBase58(),
    };
  }

  if (params.exitMode === 2 && params.exitProgram) {
    const dest = new PublicKey(params.exitProgram);
    const [allowedExit] = PublicKey.findProgramAddressSync(
      [ALLOWED_EXIT_SEED, dest.toBuffer()],
      programId,
    );
    const aInfo = await connection.getAccountInfo(allowedExit, 'confirmed');
    if (!aInfo) {
      throw new Error(`第三出口未登记：${allowedExit.toBase58()} 不存在，请先由 admin 调 allow_exit 登记该目标账户`);
    }
    if (!aInfo.owner.equals(programId)) throw new Error('AllowedExit 账户 owner 不是本程序，拒绝发币');
    if (aInfo.data.length < 74) throw new Error('AllowedExit 账户数据长度异常，拒绝发币');
    const destField = new PublicKey(aInfo.data.subarray(8, 40));
    const ownerProgram = new PublicKey(aInfo.data.subarray(40, 72));
    if (!destField.equals(dest)) throw new Error('AllowedExit 登记的收款地址与填写的目标账户不一致');
    if (aInfo.data[72] !== 1) throw new Error('该第三出口已被 admin 停用（active=false），不能用于新发币');
    const dInfo = await connection.getAccountInfo(dest, 'confirmed');
    if (!dInfo) throw new Error('第三出口目标账户不存在（必须已付租金，链上要有账户）');
    if (!ownerProgram.equals(dInfo.owner)) throw new Error('目标账户的 owner 与登记时不符，请让 admin 重新 allow_exit');
    if (dInfo.executable) throw new Error('第三出口不能是可执行程序账户');
    if (dInfo.owner.equals(SystemProgram.programId)) throw new Error('第三出口不能是普通钱包，必须是程序持有的账户');
    if (dInfo.owner.equals(programId)) throw new Error('第三出口不能是本协议自有账户');
  }

  const [anchorMod, dbcSdk] = await Promise.all([
    import('@coral-xyz/anchor'),
    import('@meteora-ag/dynamic-bonding-curve-sdk'),
  ]);
  type BNLike = { toString(): string };
  const BN = (anchorMod as unknown as { BN: new (n: number | string) => BNLike }).BN;
  const dbc = new dbcSdk.DynamicBondingCurveClient(connection, 'confirmed');
  const pool = dbcPoolAddress(dbcConfig, mintKp.publicKey);
  const devBuyLamports = lamports(params.devBuySol ?? 0);

  let signature = '';
  let buySignature: string | undefined;

  const poolExists = Boolean(await connection.getAccountInfo(pool, 'confirmed'));
  if (!poolExists) {
    params.onStep?.('pool');
    const tx = await dbc.creator.createPoolWithFirstBuy({
      createPoolParam: {
        name: meta.name,
        symbol: meta.symbol,
        uri: meta.uri,
        payer,
        poolCreator: payer,
        config: dbcConfig,
        baseMint: mintKp.publicKey,
      },
      firstBuyParam: devBuyLamports > 0
        ? ({
            buyer: payer,
            receiver: payer,
            buyAmount: new BN(devBuyLamports),
            minimumAmountOut: new BN(0),
            referralTokenAccount: null,
          } as unknown as Parameters<typeof dbc.creator.createPoolWithFirstBuy>[0]['firstBuyParam'])
        : undefined,
    });
    await prepareTransaction(connection, tx, payer);
    tx.partialSign(mintKp);
    const signed = await signTransaction(tx);
    const sig = await connection.sendRawTransaction(signed.serialize(), { maxRetries: 3 });
    await confirmByPolling(connection, sig);
    signature = sig;
    buySignature = devBuyLamports > 0 ? sig : undefined;
  }

  const virtualPool = await dbc.state.getPool(pool);
  if (!virtualPool) throw new Error('DBC pool 数据不可读');
  const currentCreator = virtualPool.poolState.creator;

  params.onStep?.('register');
  const tx2 = new Transaction();
  if (!currentCreator.equals(tokenConfig)) {
    if (!currentCreator.equals(payer)) throw new Error('pool creator 已属于其他地址，无法续跑');
    const transferTx = await dbc.creator.transferPoolCreator({
      pool,
      creator: payer,
      newCreator: tokenConfig,
    });
    for (const ix of transferTx.instructions) tx2.add(ix);
  }
  tx2.add(buildCreateChildTokenIx(programId, {
    creator: payer,
    config,
    childMint: mintKp.publicKey,
    allowedCurve,
    dbcConfig,
    dbcPool: pool,
    tokenConfig,
    launchReceipt,
    opsVault,
    meta: {
      name: meta.name,
      symbol: meta.symbol,
      uri: meta.uri,
    },
    exitMode: params.exitMode,
    exitProgram: params.exitProgram ? new PublicKey(params.exitProgram) : PublicKey.default,
    exitDataHash: params.exitDataHash ?? new Array(32).fill(0),
  }));

  await prepareTransaction(connection, tx2, payer);
  tx2.partialSign(mintKp);
  const signed2 = await signTransaction(tx2);
  const sig2 = await connection.sendRawTransaction(signed2.serialize(), { maxRetries: 3 });
  await confirmByPolling(connection, sig2);
  if (!signature) signature = sig2;

  return {
    mint: mintKp.publicKey.toBase58(),
    signature,
    tokenConfig: tokenConfig.toBase58(),
    pool: pool.toBase58(),
    buySignature,
  };
}

export const lamports = (sol: number) => Math.round(sol * LAMPORTS_PER_SOL);

export function dbcPoolAddress(dbcConfig: PublicKey, mint: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('pool'), dbcConfig.toBuffer(), mint.toBuffer(), WSOL_MINT.toBuffer()],
    DBC_PROGRAM_ID,
  )[0];
}

function fixedBytes(text: string, len: number): Uint8Array {
  const out = new Uint8Array(len);
  const src = Buffer.from(text, 'utf8');
  out.set(src.subarray(0, len));
  return out;
}

function buildCreateChildTokenIx(
  programId: PublicKey,
  a: {
    creator: PublicKey;
    config: PublicKey;
    childMint: PublicKey;
    allowedCurve: PublicKey;
    dbcConfig: PublicKey;
    dbcPool: PublicKey;
    tokenConfig: PublicKey;
    launchReceipt: PublicKey;
    opsVault: PublicKey;
    meta: { name: string; symbol: string; uri: string };
    exitMode: ExitMode;
    exitProgram: PublicKey;
    exitDataHash: number[];
  },
): TransactionInstruction {
  const hash = new Uint8Array(32);
  hash.set(a.exitDataHash.slice(0, 32));
  const data = Buffer.concat([
    ixDisc('create_child_token'),
    Buffer.from(fixedBytes(a.meta.name, 32)),
    Buffer.from(fixedBytes(a.meta.symbol, 10)),
    Buffer.from(fixedBytes(a.meta.uri, 200)),
    Buffer.from([a.exitMode]),
    a.exitProgram.toBuffer(),
    Buffer.from(hash),
  ]);

  const keys = [
    { pubkey: a.creator, isSigner: true, isWritable: true },
    { pubkey: a.config, isSigner: false, isWritable: true },
    { pubkey: a.childMint, isSigner: true, isWritable: false },
    { pubkey: a.allowedCurve, isSigner: false, isWritable: false },
    { pubkey: DBC_PROGRAM_ID, isSigner: false, isWritable: false },
    { pubkey: a.dbcConfig, isSigner: false, isWritable: false },
    { pubkey: a.dbcPool, isSigner: false, isWritable: false },
    { pubkey: a.tokenConfig, isSigner: false, isWritable: true },
    { pubkey: a.launchReceipt, isSigner: false, isWritable: true },
    { pubkey: a.opsVault, isSigner: false, isWritable: true },
    { pubkey: TOKEN_2022_PROGRAM_ID, isSigner: false, isWritable: false },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ];
  if (a.exitMode === 2) {
    const [allowedExit] = PublicKey.findProgramAddressSync(
      [Buffer.from(ALLOWED_EXIT_SEED), a.exitProgram.toBuffer()],
      programId,
    );
    keys.push({ pubkey: allowedExit, isSigner: false, isWritable: false });
    keys.push({ pubkey: a.exitProgram, isSigner: false, isWritable: false });
  }

  return new TransactionInstruction({ programId, keys, data });
}

export async function probeLaunch(
  connection: Connection,
  mintLease: { secret: number[] },
  dbcConfig?: string,
  programId?: string,
): Promise<{
  mint: string;
  mintExists: boolean;
  pool?: string;
  poolExists: boolean;
  tokenConfig?: string;
  tokenConfigExists: boolean;
}> {
  const mintKp = Keypair.fromSecretKey(Uint8Array.from(mintLease.secret));
  const mint = mintKp.publicKey.toBase58();
  const mintExists = !!(await connection.getAccountInfo(mintKp.publicKey, 'confirmed'));
  let pool: string | undefined;
  let poolExists = false;
  if (dbcConfig) {
    pool = dbcPoolAddress(new PublicKey(dbcConfig), mintKp.publicKey).toBase58();
    poolExists = !!(await connection.getAccountInfo(new PublicKey(pool), 'confirmed'));
  }
  let tokenConfig: string | undefined;
  let tokenConfigExists = false;
  if (programId) {
    tokenConfig = PublicKey.findProgramAddressSync(
      [Buffer.from('token_config'), mintKp.publicKey.toBuffer()],
      new PublicKey(programId),
    )[0].toBase58();
    tokenConfigExists = !!(await connection.getAccountInfo(new PublicKey(tokenConfig), 'confirmed'));
  }
  return { mint, mintExists, pool, poolExists, tokenConfig, tokenConfigExists };
}

async function confirmByPolling(connection: Connection, signature: string) {
  for (let i = 0; i < 90; i++) {
    const status = (await connection.getSignatureStatus(signature, { searchTransactionHistory: true }))?.value;
    if (status?.err) throw new Error(`transaction failed: ${JSON.stringify(status.err)} sig=${signature}`);
    if (status && (status.confirmationStatus === 'confirmed' || status.confirmationStatus === 'finalized')) return;
    await new Promise((r) => setTimeout(r, 800));
  }
  throw new Error(`transaction not confirmed in time: ${signature}`);
}

async function prepareTransaction(connection: Connection, tx: Transaction, feePayer: PublicKey) {
  if (!tx.feePayer) tx.feePayer = feePayer;
  tx.recentBlockhash = (await connection.getLatestBlockhash('confirmed')).blockhash;
}
