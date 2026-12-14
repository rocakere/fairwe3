// 版本1（第六世界）发射链路。
//
// 与版本0 的根本差别：mint 不再由我们自己 createAccount/InitializeMint，而是由 DBC 的
// 建池指令在 handler 内部创建（Token-2022 + Metadata 一次成型）；登记也不再是
// `init_token_config(tax_dest)` + 事后 `set_token_fee_route`，而是发币当下调用
// `create_child_token(meta, exit_mode, exit_program, exit_data_hash)`，三个出口一次定死、
// 无 setter、无回落。发币另收 0.01 SOL，合约内部直接转进 ops_vault。
//
// 交易拆分：建池（+可选首买）一笔，转 creator + 登记一笔。登记必须与「转 creator」同笔，
// 否则中间会留下 creator 还是发币人的空窗；而 mint 私钥只在发币人手里，抢注者拿不到签名，
// 所以两笔之间的窗口不构成抢注风险。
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
/** 与合约 constants.rs 的 ALLOWED_EXIT_SEED 一致：allowed_exit PDA = [b"allowed_exit", destination]。 */
const ALLOWED_EXIT_SEED = Buffer.from('allowed_exit');
/** AllowedCurve 里 active / dbc_config 的偏移（合约 state.rs 布局，前面 8 字节是 anchor 判别器）。 */
const CURVE_DBC_CONFIG_OFF = 40;
const CURVE_ACTIVE_OFF = 104;
/** Config 里 mother_mint / ops_vault / paused 的偏移（同上）。 */
const CFG_MOTHER_MINT_OFF = 72;
const CFG_OPS_VAULT_OFF = 296;
const CFG_PAUSED_OFF = 392;

/**
 * 元数据清洗：合约只把定长数组原样落库，不清洗就等于把用户输入直连到链上展示。
 * 三类杂质必须在这里去掉：控制字符（含换行/制表/零宽）、双向覆盖符（会把界面文字反过来显示）、
 * 连续空白。长度按 UTF-8 字节算（合约按字节截），超限直接报错——静默截断会让用户以为改成功了。
 */
export function sanitizeMeta(meta: { name: string; symbol: string; uri: string }) {
  const clean = (s: string) =>
    s
      // 零宽与双向覆盖符：直接删掉（换成空格会在地址里插出多余空格）
      .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
      // 控制字符（含换行/制表）：换成空格，交给下面折叠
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
/** 发币固定手续费（lamports）。链上常量，改不了；页面照实显示。 */
export const LAUNCH_FEE_LAMPORTS = 10_000_000;

const ixDisc = (name: string) =>
  Buffer.from(createHash('sha256').update(`global:${name}`).digest().subarray(0, 8));

/** 0 = 创作者钱包，1 = FAIR 加池金库，2 = 创作者指定的程序账户。发币时定死。 */
export type ExitMode = 0 | 1 | 2;

export type LaunchParams = {
  name: string;
  symbol: string;
  uri: string;
  /** 85% 的出口：链上 ExitMode 枚举，发币那一笔写死，事后没有 setter。 */
  exitMode: ExitMode;
  /** exitMode=2 时的目标账户：必须是程序持有、非可执行、非本协议、已付租金。 */
  exitProgram?: string;
  /** 出口侧的 32 字节数据哈希（出口程序自己约定；不填就是全零）。 */
  exitDataHash?: number[];
  /** 首次买入（SOL）。0 = 不买；与建池同一笔原子执行。 */
  devBuySol?: number;
  /** 通过钱包签名挑战预留出来的 mint 私钥（尾号必须是 fair）。 */
  mintLease: { secret: number[]; leaseId: string };
  programId: string;
  /** 当前网络的 DBC partner config（子币表）。v1 没有这张表就发不出币。 */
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

  // 元数据先清洗再落链：DBC 建池写进 Metadata 与 create_child_token 写进 TokenConfig 必须是同一份，
  // 否则同一枚币在钱包和官网上会显示成两个名字。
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

  // 发币前置预检（都是「发了也白发」的坑，必须在建池前拦住，否则留下孤儿池 + 废 mint）：
  //   1. config 必须是本网络本程序的（RPC 指错链时，config 不存在或 owner 不对）
  //   2. config.paused —— 暂停期间 create_child_token 直接 Paused，建池却会成功
  //   3. 母币已铸出 —— 否则注册 MotherMintMissing
  //   4. ops_vault 与 config 登记的一致且存在 —— 合约按地址硬校验，不一致必 VaultMismatch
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
  // 账户「不存在」不算错：合约收手续费走的是 System transfer，第一笔 0.01 SOL 会自动建户；
  // 而 ops_vault 是零数据的 System 账户，sweep_ops_vault 把它清零后运行时就会回收它，
  // 所以「刚被 sweep 过」的正常状态就是查不到账户（2026-12-13 devnet 就是这样被误拦的）。
  // 只有地址被别的账户占了（owner 非 System 或带数据）才是真错，那种情况合约必 VaultMismatch。
  const opsVaultInfo = await connection.getAccountInfo(opsVault, 'confirmed');
  if (opsVaultInfo && (!opsVaultInfo.owner.equals(SystemProgram.programId) || opsVaultInfo.data.length !== 0)) {
    throw new Error('运营金库地址被非系统账户占用，拒绝发币');
  }

  // 先确认这张曲线表已经在程序里登记过且仍启用。缺这行白名单时，建池会成功、登记必定失败，
  // 结果是留下一个孤儿池 + 一枚没人认领的 mint（2026-12-09 devnet 现场踩过）。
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

  // 已登记过 = 续跑，不重复发币。
  const existing = await connection.getAccountInfo(tokenConfig, 'confirmed');
  if (existing) {
    return {
      mint: mintKp.publicKey.toBase58(),
      signature: '',
      tokenConfig: tokenConfig.toBase58(),
      pool: dbcPoolAddress(dbcConfig, mintKp.publicKey).toBase58(),
    };
  }

  // 第三出口的链上预检：账户面拼错或 AllowedExit 没登记，会让「建池成功、登记失败」，
  // 留下一枚孤儿 mint。发币前先按合约同一口径把两枚账户核一遍。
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
    // DBC 在 handler 内 createAccount + InitializeMint(Token-2022) + 写 Metadata，
    // 所以 baseMint 必须是链上尚不存在的 keypair，且要作为 signer 传进去。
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

  // ---- 第二笔：creator 转给 token_config PDA + create_child_token ----
  // 曲线池的 creator 由 SDK 解码（C5/C6）：手读 104..136 拿到的是 quote mint，
  // 不是发币人，会把「创建者」显示成一个无关地址。SDK 的 VirtualPool 字段跟着程序布局维护。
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

/** 手工拼 create_child_token：Anchor 判别器 + TokenMeta(name/symbol/uri) + exit_mode + 两个 32 字节。 */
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
  // 第三出口的账户面固定两枚（合约 create_child_token 明文要求）：
  //   [0] AllowedExit PDA —— 由 [allowed_exit, destination] 派生，admin 预登记过才 active
  //   [1] destination 本身 —— 85% 的唯一收款地址，会写进 TokenConfig.exit_program
  // 只追加 destination 会把 [0] 顶成收款地址，链上 require_keys_eq 直接 InvalidParameter，
  // 也就是「选 External 就一定发不出去」。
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

/**
 * 报错后核对链上：mint / DBC 池是否已存在。
 * 用于 UI 区分「真失败」与「链上已成功但界面误报」，避免用户重发浪费限流额度。
 */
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
  // 登记成功的唯一判据是 token_config PDA 存在：池子和 mint 都可能在「建池成功、登记失败」时残留。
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

/**
 * 轮询确认交易。
 * 本地 / 部分 RPC 的 websocket 订阅不可用，connection.confirmTransaction 会一直等到超时
 * （交易其实已经 finalized）。这里统一用 getSignatureStatuses 轮询。
 */
async function confirmByPolling(connection: Connection, signature: string) {
  for (let i = 0; i < 90; i++) {
    const status = (await connection.getSignatureStatus(signature, { searchTransactionHistory: true }))?.value;
    if (status?.err) throw new Error(`transaction failed: ${JSON.stringify(status.err)} sig=${signature}`);
    if (status && (status.confirmationStatus === 'confirmed' || status.confirmationStatus === 'finalized')) return;
    await new Promise((r) => setTimeout(r, 800));
  }
  throw new Error(`transaction not confirmed in time: ${signature}`);
}

/** 补齐 feePayer + recentBlockhash：钱包适配器不会替我们补，缺失时 partialSign 会直接报错。 */
async function prepareTransaction(connection: Connection, tx: Transaction, feePayer: PublicKey) {
  if (!tx.feePayer) tx.feePayer = feePayer;
  // 无条件刷新 blockhash：从上传图片到在钱包里点确认可能隔一两分钟，devnet 的 blockhash
  // 只活约 150 个 slot，带旧 hash 发出去就是 "Blockhash not found"。
  tx.recentBlockhash = (await connection.getLatestBlockhash('confirmed')).blockhash;
}
