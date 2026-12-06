import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import {
  TOKEN_2022_PROGRAM_ID,
  getMintLen,
  createInitializeMintInstruction,
  createMintToInstruction,
  createAssociatedTokenAccountInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { createHash } from 'crypto';

const WSOL_MINT = new PublicKey('So11111111111111111111111111111111111111112');

/** Default for local no-DBC mode. Real launches read decimals from the DBC config. */
export const LAUNCH_DECIMALS = 6;
export const LAUNCH_SUPPLY = 1_000_000_000;
/**
 * The 0.5% is a **trading fee**, not a transfer fee: it is taken by the DBC curve and by the
 * DAMM v2 pool after migration, in SOL, and claimed by the treasury program. There is no
 * Token-2022 TransferFeeConfig on any launch — that is why a plain wallet transfer, an OTC
 * deal or a CEX deposit costs nothing.
 */
export const LAUNCH_FEE_BPS = 0;

const ixDisc = (name: string) =>
  Buffer.from(createHash('sha256').update(`global:${name}`).digest().subarray(0, 8));

export type LaunchParams = {
  name: string;
  symbol: string;
  uri: string;
  /** 0 = 创作者钱包（默认），1 = FAIR 加池金库。第三出口不走 init（链上拒 2），
   *  由发射后一次性 set_token_fee_route 绑定，见 feeRouteDest。 */
  taxDest: 0 | 1;
  /** Reserved through a wallet-signature challenge and an atomic Upstash lease. */
  mintLease: { secret: number[]; leaseId: string };
  /** 第三出口（决策 2）：85% 定向到创作者程序持有账户；发射后一次性 set_token_fee_route，不可逆。空 = 不绑。 */
  feeRouteDest?: string;
  /** 首次买入（SOL）。0 = 不买；与建池在同一笔交易内原子执行。 */
  devBuySol?: number;
  /** 当前网络上的程序地址（随网络切换传入）。 */
  programId: string;
  /** 当前网络的 DBC partner config（子币）；空 = 跳过建池与首买。 */
  dbcConfig: string;
  /** 母币 FAIR 的 DBC config（与子币分离）。isMother=true 时建池用这张。 */
  motherDbcConfig?: string;
  /** 显式母币分支：true = 本次发射母币 FAIR，用 motherDbcConfig；默认 false = 子币。 */
  isMother?: boolean;
  /** 进度回调，给页面显示当前在做哪一步。 */
  onStep?: (step: LaunchStep) => void;
};

export type LaunchStep = 'mint' | 'register' | 'pool';

export type LaunchResult = {
  mint: string;
  signature: string;
  tokenConfig: string;
  /** 曲线池地址（配了 DBC config 才有）。 */
  pool?: string;
  /** 建池 + 首次买入那一笔的签名。 */
  buySignature?: string;
  /** 用户填了首次买入，但没配 DBC config（本地跑 UI）时置 true。 */
  poolSkipped?: boolean;
  /** 币已发射成功，但第三出口绑定交易失败：85% 回落创作者钱包，页面单独提示。 */
  routeFailed?: boolean;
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
  const [tokenConfig] = PublicKey.findProgramAddressSync(
    [Buffer.from('token_cfg'), mintKp.publicKey.toBuffer()],
    programId,
  );
  const [config] = PublicKey.findProgramAddressSync([Buffer.from('config')], programId);
  void config; // kept for the PDA derivation record; no transfer-fee authority is set any more

  // ============ 第一步：建池（配了 DBC config 时，mint 由 DBC 创建） ============
  //
  // 关键事实（DBC 源码 InitializeVirtualPoolWithToken2022Ctx 注释：
  // "Unique token mint address, initialized in the handler"）：
  // DBC 的 initialize_virtual_pool_with_token2022 会在 handler 内部调用
  // create_token_2022_base_mint(payer, base_mint, pool_authority, ...)，即 **由 DBC 自己
  // createAccount + InitializeMint + 写 metadata + 加 transferFeeConfig（费率取 config）**。
  // 所以 baseMint 必须是"链上尚不存在"的 keypair（也正因如此 DBC 把它列为 signer）。
  // 我们如果先 createAccount 这个 mint，DBC 的 system allocate 会报
  // "Allocate: account … already in use"（实测 custom error 0x0，三次）。
    // decimals / fee / maxFee / metadata 全部取自 DBC config（实测复现：6 位、
  // 150bps、maxFee=10 SOL、withdrawWithheldAuthority = 协议 config PDA）。
  const effDbcConfig = params.isMother && params.motherDbcConfig ? params.motherDbcConfig : params.dbcConfig;
  const useDbc = Boolean(effDbcConfig);
  // ---- init_token_config 必须与 mint 的创建落在同一笔交易里 ----
  // mint 一旦上链而登记还没落，任何人都能抢先把自己的钱包登记成 `creator`（token_cfg
  // 只能初始化一次），此后这位用户 0.5% 里的 85% 全部流向抢跑者。把「建 mint/建池」与
  // 「登记」压进同一笔交易，中间就没有可插队的窗口。
    // 0.5% 只在交易端收（DBC 曲线费 + 迁移后 DAMM 池费，全 SOL），mint 本身不带
    // TransferFeeConfig，所以登记时 fee_bps / max_fee 一律写 0。
    const initTokenConfigIx = new TransactionInstruction({
      programId,
      keys: [
        { pubkey: payer, isSigner: true, isWritable: true },
        { pubkey: mintKp.publicKey, isSigner: false, isWritable: false },
        { pubkey: payer, isSigner: true, isWritable: false },
        { pubkey: tokenConfig, isSigner: false, isWritable: true },
        { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      ],
      data: Buffer.concat([ixDisc('init_token_config'), new Uint8Array([params.taxDest])]),
    });
  const existingConfig = await connection.getAccountInfo(tokenConfig, 'confirmed');
  if (existingConfig) {
    if (!existingConfig.owner.equals(programId) || existingConfig.data.length < 73 || !payer.toBuffer().equals(existingConfig.data.subarray(40, 72))) {
      throw new Error('该 mint 的 token_config 已被其他 creator 登记，已停止以保护费用归属');
    }
    if (existingConfig.data[72] !== params.taxDest) throw new Error('该 mint 已登记不同的 85% 出口，请恢复原选项后续跑');
  }
  let registered = existingConfig !== null;
  let signature = '';
  let pool: string | undefined;
  let buySignature: string | undefined;
  let poolSkipped = false;

  if (useDbc) {
    params.onStep?.('pool');
    const [anchorMod, dbcSdk] = await Promise.all([
      import('@coral-xyz/anchor'),
      import('@meteora-ag/dynamic-bonding-curve-sdk'),
    ]);
    const BN = (anchorMod as unknown as { BN: new (n: number | string) => unknown }).BN as new (
      n: number | string,
    ) => { toString(): string };
    const dbc = new dbcSdk.DynamicBondingCurveClient(connection, 'confirmed');
    const dbcConfig = new PublicKey(effDbcConfig);
    const devBuyLamports = lamports(params.devBuySol ?? 0);
    // 建池与首买同一笔成交，池价还是开盘价，没有可被抢跑的窗口
    // `as unknown as` 只用来桥接 BN 在 anchor 的 CommonJS 导出与 SDK 的 .d.ts 类型，
    // 运行时就是同一个 BN。
    pool = dbcSdk.deriveDbcPoolAddress(WSOL_MINT, mintKp.publicKey, dbcConfig).toBase58();
    const poolAlreadyExists = await connection.getAccountInfo(new PublicKey(pool), 'confirmed');
    if (poolAlreadyExists) {
      if (!registered) {
        params.onStep?.('register');
        const registerTx = new Transaction().add(initTokenConfigIx);
        await prepareTransaction(connection, registerTx, payer);
        const signedRegister = await signTransaction(registerTx);
        const registerSig = await connection.sendRawTransaction(signedRegister.serialize(), { maxRetries: 3 });
        await confirmByPolling(connection, registerSig);
        registered = true;
      }
    } else {
      let tx = await dbc.creator.createPoolWithFirstBuy({
        createPoolParam: {
          name: params.name,
          symbol: params.symbol,
          uri: params.uri,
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
      // 方案②：交易超限时把首买拆出去单独发，保证「建池 + 登记」永远原子内联。
      // 登记指令要求 mint 已存在（InterfaceAccount<Mint>），绝不能在建池之前单独发登记。
      let splitBuy = false;
      if (Buffer.from(tx.serializeMessage()).length + (registered ? 0 : 90) > 1232 && devBuyLamports > 0) {
        tx = await dbc.creator.createPoolWithFirstBuy({
          createPoolParam: {
            name: params.name,
            symbol: params.symbol,
            uri: params.uri,
            payer,
            poolCreator: payer,
            config: dbcConfig,
            baseMint: mintKp.publicKey,
          },
          firstBuyParam: undefined,
        });
        await prepareTransaction(connection, tx, payer);
        splitBuy = true;
      }
      if (!registered) {
        if (Buffer.from(tx.serializeMessage()).length + 90 > 1232) throw new Error('建池交易超限，无法原子登记，请重试');
        tx.add(initTokenConfigIx);
        registered = true;
      }
      tx.partialSign(mintKp);
      const signed = await signTransaction(tx);
      const sig = await connection.sendRawTransaction(signed.serialize(), { maxRetries: 3 });
      await confirmByPolling(connection, sig);
      signature = sig;
      buySignature = splitBuy ? undefined : sig;
      if (splitBuy) {
        // 池已确认存在，单独补首买（swapBaseForQuote=false = 用 SOL 买币）
        const buyTx = await dbc.pool.swap({
          owner: payer,
          pool: new PublicKey(pool),
          amountIn: new BN(devBuyLamports),
          minimumAmountOut: new BN(0),
          swapBaseForQuote: false,
          referralTokenAccount: null,
        } as unknown as Parameters<typeof dbc.pool.swap>[0]);
        await prepareTransaction(connection, buyTx, payer);
        const signedBuy = await signTransaction(buyTx);
        const sigBuy = await connection.sendRawTransaction(signedBuy.serialize(), { maxRetries: 3 });
        await confirmByPolling(connection, sigBuy);
        buySignature = sigBuy;
      }
    }

    // ---- 把曲线 creator 转给 token_config PDA ----
    // 迁移前后所有 creator 交易费都只能由这个 PDA 自签领取（claim_token_curve_fee /
    // 池费 claim），发币人自己、任何第三方都拿不走。这一笔必须由发币人签（他是当前
    // creator），转完即放弃对费用的直接支配。
    // set_token_curve（把曲线 pin 进 token_config）只有 distributor 能调，由后台 keeper 补，
    // 不在用户这笔里。
    try {
      const poolData = await connection.getAccountInfo(new PublicKey(pool), 'confirmed');
      if (!poolData || poolData.data.length < 136) throw new Error('DBC pool 数据不可读');
      const currentCreator = new PublicKey(poolData.data.subarray(104, 136));
      if (!currentCreator.equals(tokenConfig)) {
        if (!currentCreator.equals(payer)) throw new Error('pool creator 已属于其他地址，无法续跑');
        const transferTx = await dbc.creator.transferPoolCreator({
          pool: new PublicKey(pool),
          creator: payer,
          newCreator: tokenConfig,
        });
        await prepareTransaction(connection, transferTx, payer);
        const signedTc = await signTransaction(transferTx);
        const sigTc = await connection.sendRawTransaction(signedTc.serialize(), { maxRetries: 3 });
        await confirmByPolling(connection, sigTc);
      }

      const latestConfig = await connection.getAccountInfo(tokenConfig, 'confirmed');
      const alreadyBound = Boolean(
        latestConfig && latestConfig.data.length >= 169 &&
        new PublicKey(pool).toBuffer().equals(latestConfig.data.subarray(137, 169)),
      );
      if (!alreadyBound) {
        const bindIx = new TransactionInstruction({
          programId,
          keys: [
            { pubkey: config, isSigner: false, isWritable: false },
            { pubkey: mintKp.publicKey, isSigner: false, isWritable: false },
            { pubkey: tokenConfig, isSigner: false, isWritable: true },
            { pubkey: dbcConfig, isSigner: false, isWritable: false },
            { pubkey: new PublicKey(pool), isSigner: false, isWritable: false },
          ],
          data: ixDisc('bind_token_curve'),
        });
        const bindTx = new Transaction().add(bindIx);
        await prepareTransaction(connection, bindTx, payer);
        const signedBind = await signTransaction(bindTx);
        const sigBind = await connection.sendRawTransaction(signedBind.serialize(), { maxRetries: 3 });
        await confirmByPolling(connection, sigBind);
      }
    } catch (e) {
      throw new Error(`creator 转移或曲线绑定失败，可用同一 mint 租约续跑: ${(e as Error).message}`);
    }
  } else {
    // ---- 无 DBC config（本地无池模式）：支持 mint 已存在后的补登记续跑 ----
    const mintInfo = await connection.getAccountInfo(mintKp.publicKey, 'confirmed');
    if (mintInfo) {
      if (!mintInfo.owner.equals(TOKEN_2022_PROGRAM_ID)) throw new Error('mint 已存在但不属于 Token-2022');
      if (!registered) {
        params.onStep?.('register');
        const resumeTx = new Transaction().add(initTokenConfigIx);
        await prepareTransaction(connection, resumeTx, payer);
        const signedResume = await signTransaction(resumeTx);
        signature = await connection.sendRawTransaction(signedResume.serialize(), { maxRetries: 3 });
        await confirmByPolling(connection, signature);
        registered = true;
      }
    } else {
      const mintSpace = getMintLen([]);
      const mintRent = await connection.getMinimumBalanceForRentExemption(mintSpace);
      const creatorAta = getAssociatedTokenAddressSync(mintKp.publicKey, payer, true, TOKEN_2022_PROGRAM_ID);
      const tx1 = new Transaction().add(
        SystemProgram.createAccount({
          fromPubkey: payer,
          newAccountPubkey: mintKp.publicKey,
          space: mintSpace,
          lamports: mintRent,
          programId: TOKEN_2022_PROGRAM_ID,
        }),
        createInitializeMintInstruction(mintKp.publicKey, LAUNCH_DECIMALS, payer, null, TOKEN_2022_PROGRAM_ID),
        createAssociatedTokenAccountInstruction(payer, creatorAta, payer, mintKp.publicKey, TOKEN_2022_PROGRAM_ID),
        createMintToInstruction(
          mintKp.publicKey,
          creatorAta,
          payer,
          BigInt(LAUNCH_SUPPLY) * BigInt(10) ** BigInt(LAUNCH_DECIMALS),
          [],
          TOKEN_2022_PROGRAM_ID,
        ),
      );
      if (!registered) tx1.add(initTokenConfigIx);
      params.onStep?.('mint');
      await prepareTransaction(connection, tx1, payer);
      tx1.partialSign(mintKp);
      const signed1 = await signTransaction(tx1);
      signature = await connection.sendRawTransaction(signed1.serialize(), { maxRetries: 3 });
      await confirmByPolling(connection, signature);
      registered = true;
    }
    if (lamports(params.devBuySol ?? 0) > 0) poolSkipped = true;
  }

  // ---- 兜底：只有原子化没做成（交易体积超 1232 字节）时才单独发登记 ----
  // record_launch 只允许 config.distributor 调用，普通发币人必然 Unauthorized，
  // 所以用户这笔只发 init_token_config；发币统计由 distributor/keeper 另行记账。
  if (!registered) {
    params.onStep?.('register');
    const tx2 = new Transaction().add(initTokenConfigIx);
    await prepareTransaction(connection, tx2, payer);
    const signed2 = await signTransaction(tx2);
    const sig2 = await connection.sendRawTransaction(signed2.serialize(), { maxRetries: 3 });
    await confirmByPolling(connection, sig2);
  }

  // ---- 第三出口（决策 2）：85% 定向到创作者程序账户，creator 签名、一次性不可逆 ----
  // 目标必须是程序持有账户（普通钱包会被链上拒绝）；绑定后平台不再持有也无法改道。
  // 绑定失败不影响已发射的币：85% 按 tax_dest 回落（默认创作者钱包），页面单独提示。
  let routeFailed = false;
  if (params.feeRouteDest) {
    try {
      const dest = new PublicKey(params.feeRouteDest);
      const [feeRoute] = PublicKey.findProgramAddressSync(
        [Buffer.from('fee_route'), mintKp.publicKey.toBuffer()],
        programId,
      );
      const routeIx = new TransactionInstruction({
        programId,
        keys: [
          { pubkey: payer, isSigner: true, isWritable: true },
          { pubkey: tokenConfig, isSigner: false, isWritable: false },
          { pubkey: feeRoute, isSigner: false, isWritable: true },
          { pubkey: dest, isSigner: false, isWritable: false },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        data: Buffer.concat([ixDisc('set_token_fee_route'), dest.toBuffer()]),
      });
      const routeTx = new Transaction().add(routeIx);
      await prepareTransaction(connection, routeTx, payer);
      const signedRoute = await signTransaction(routeTx);
      const sigRoute = await connection.sendRawTransaction(signedRoute.serialize(), { maxRetries: 3 });
      await confirmByPolling(connection, sigRoute);
    } catch {
      routeFailed = true;
    }
  }

  return {
    mint: mintKp.publicKey.toBase58(),
    signature,
    tokenConfig: tokenConfig.toBase58(),
    pool,
    buySignature,
    poolSkipped,
    routeFailed,
  };
}

export const lamports = (sol: number) => Math.round(sol * LAMPORTS_PER_SOL);

/**
 * 报错后核对链上：mint / DBC 池是否已存在。
 * 用于 UI 区分「真失败」与「链上已成功但界面误报」，避免用户重发浪费限流额度。
 */
export async function probeLaunch(
  connection: Connection,
  mintLease: { secret: number[] },
  dbcConfig?: string,
): Promise<{ mint: string; mintExists: boolean; pool?: string; poolExists: boolean }> {
  const mintKp = Keypair.fromSecretKey(Uint8Array.from(mintLease.secret));
  const mint = mintKp.publicKey.toBase58();
  const mintExists = !!(await connection.getAccountInfo(mintKp.publicKey, 'confirmed'));
  let pool: string | undefined;
  let poolExists = false;
  if (dbcConfig) {
    const dbcSdk = await import('@meteora-ag/dynamic-bonding-curve-sdk');
    pool = dbcSdk.deriveDbcPoolAddress(WSOL_MINT, mintKp.publicKey, new PublicKey(dbcConfig)).toBase58();
    poolExists = !!(await connection.getAccountInfo(new PublicKey(pool), 'confirmed'));
  }
  return { mint, mintExists, pool, poolExists };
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
  // 无条件刷新 blockhash。DBC SDK 建池时会自带一个它自己取的 blockhash，而用户从
  // 上传图片到在钱包里点确认可能要一两分钟，Devnet 的 blockhash 只活约 150 个 slot
  // （≈1 分钟），带着旧 hash 发出去就是 "Blockhash not found"。
  // 顺序很关键：这里刷新之后才做 partialSign / 钱包签名，所以不会作废任何签名。
  tx.recentBlockhash = (await connection.getLatestBlockhash('confirmed')).blockhash;
}

