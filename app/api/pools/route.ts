import { NextResponse } from 'next/server';
import { Connection, PublicKey, type FetchFn } from '@solana/web3.js';
import { DynamicBondingCurveClient, getPriceFromSqrtPrice, TokenDecimal } from '@meteora-ag/dynamic-bonding-curve-sdk';
import { CpAmm } from '@meteora-ag/cp-amm-sdk';
import { DEFAULT_NETWORK, NETWORKS, isNetworkId, serverRpcFor, type NetworkId } from '@/lib/networks';
import { getSolUsd } from '@/lib/sol-usd';
import { fetchMetadata } from '@/lib/safe-metadata-fetch';


export const maxDuration = 30;

const WSOL = new PublicKey('So11111111111111111111111111111111111111112');

/** Meteora DBC 程序（devnet / mainnet 同址）。 */
const DBC_PROGRAM_ID = new PublicKey('dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN');
/** DBC Pool 账户大小（实测 devnet 上的池子都是 424 字节）。 */
const DBC_POOL_SIZE = 424;
/** Meteora DAMM v2（CP-AMM）程序，毕业后池子搬到这里。 */
const CP_AMM_PROGRAM_ID = new PublicKey('cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG');
const CP_AMM_POOL_SIZE = 1112;
const CP_AMM_TOKEN_A_MINT_OFFSET = 168;

/**
 * 迁移后 DBC Pool 里的 `dammV2Pool` 字段仍为 null，只能反过来在 CP-AMM 程序里按 base mint 找池。
 * 只有已迁移的池才会调用（数量很少），结果按 mint 缓存 5 分钟。
 */
const dammPoolCache = new Map<string, { at: number; pool: string }>();
async function findDammPool(conn: Connection, mint: string): Promise<string> {
  const hit = dammPoolCache.get(mint);
  if (hit && Date.now() - hit.at < 300_000) return hit.pool;
  try {
    const accs = await conn.getProgramAccounts(CP_AMM_PROGRAM_ID, {
      filters: [
        { dataSize: CP_AMM_POOL_SIZE },
        { memcmp: { offset: CP_AMM_TOKEN_A_MINT_OFFSET, bytes: mint } },
      ],
      dataSlice: { offset: 0, length: 0 },
    });
    const pool = accs[0]?.pubkey.toBase58() ?? '';
    dammPoolCache.set(mint, { at: Date.now(), pool });
    return pool;
  } catch {
    return '';
  }
}

/**
 * 毕业后的真实价格：曲线池迁移后 DBC 里的储备数字就不再反映成交价了，
 * 要到 CP-AMM 池里按 SOL 储备 / 代币储备 算。结果按池缓存 5 分钟。
 */
const dammPriceCache = new Map<string, { at: number; priceSol: number; wsol: number; tok: number }>();
async function dammPriceSol(conn: Connection, pool: string): Promise<number | null> {
  const hit = dammPriceCache.get(pool);
  if (hit && Date.now() - hit.at < 300_000) return hit.priceSol;
  try {
    const st = await new CpAmm(conn).fetchPoolState(new PublicKey(pool));
    const aIsWsol = st.tokenAMint.equals(WSOL);
    const wsol = Number((aIsWsol ? st.tokenAAmount : st.tokenBAmount).toString());
    const tok = Number((aIsWsol ? st.tokenBAmount : st.tokenAAmount).toString());
    const priceSol = tok > 0 ? wsol / 1e9 / (tok / 1e6) : 0; // 模板固定 6 位小数
    dammPriceCache.set(pool, { at: Date.now(), priceSol, wsol, tok });
    return priceSol;
  } catch {
    return null;
  }
}
/** 毕业后流动性要用 DAMM 池的实时 SOL 储备；曲线池 quoteReserve 迁移后就冻结了。 */
const dammLiqCache = new Map<string, { at: number; wsol: number }>();
async function dammQuoteReserve(conn: Connection, pool: string): Promise<number | null> {
  const hit = dammLiqCache.get(pool);
  if (hit && Date.now() - hit.at < 60_000) return hit.wsol;
  try {
    const st = await new CpAmm(conn).fetchPoolState(new PublicKey(pool));
    const wsolVault = st.tokenAMint.equals(WSOL) ? st.tokenAVault : st.tokenBVault;
    const bal = await conn.getTokenAccountBalance(wsolVault);
    const wsol = Number(bal.value.amount);
    dammLiqCache.set(pool, { at: Date.now(), wsol });
    return wsol;
  } catch {
    return null;
  }
}

/** 每个网络的 FLP 程序地址（PDA 依赖它，所以要跟着网络变）。 */
function flpProgramId(net: NetworkId): string {
  return (
    (net === 'mainnet' ? process.env.NEXT_PUBLIC_PROGRAM_ID_MAINNET : '') ||
    NETWORKS[net].programId ||
    ''
  );
}

type PoolCard = {
  pool: string;
  mint: string;
  creator: string;
  name: string;
  symbol: string;
  image: string;
  uri: string;
  quoteReserve: number; // lamports
  baseReserve: number;
  threshold: number; // lamports
  progress: number; // 0..1
  isMigrated: boolean;
  activationPoint: number;
  isMother: boolean;
  /** 每枚的 SOL 价：未毕业按曲线储备算，已毕业按 CP-AMM 池储备算 */
  priceSol: number; // SOL per whole token
  /** 每枚的美元价 = priceSol × SOL/USD；汇率拿不到时为 null，前端回退显示 SOL */
  priceUsd: number | null;
  ownerConfig: string;
  /** 毕业后的 DAMM v2 池地址；没迁移或反查不到就是空串 */
  dammPool: string;
  /** 毕业后 DAMM 池实时 SOL 储备（lamports）；流动性显示用它，曲线 quoteReserve 迁移后冻结 */
  dammQuoteReserve: number | null;
  /** 链上总供应（原始单位）与精度：广场卡片算市值用，随 mint 账户一起读，不额外发请求 */
  supply: number;
  decimals: number;
  /** metadata json 里的社交链接（可选，缺失为空串） */
  website: string;
  twitter: string;
  telegram: string;
};

type PlatformPayload = {
  net: NetworkId;
  ok: boolean;
  reason?: string;
  fairMint: string;
  fairPool: string;
  dbcConfig: string;
  threshold: number;
  pools: PoolCard[];
  /** SOL/USD 汇率（Jupiter，24h 刷新）；拿不到为 null */
  solUsd: number | null;
  solUsdAt: number | null;
  stats: { launched: number | null; raisedSol: number | null; poolCount: number; totalRaised: number };
  platform: {
    totalBurned: number;
    totalDividends: number;
    dividendRound: number;
    fairAddedToPools: number;
    vaults: { dividend: string; ops: string; liq: string };
    vaultLamports: { dividend: number; ops: number; liq: number };
    fairCurveBound: boolean;
  };
  fetchedAt: number;
};

/** 进程内缓存：公共 RPC 的全量扫描很贵，60 秒内复用一份。 */
let cache: { key: string; at: number; data: PlatformPayload } | null = null;
const CACHE_TTL_MS = 60_000;

/**
 * 可选代理：只有在环境里显式给了 `SOLANA_FETCH_PROXY` 时才会走代理。
 * Vercel 上不需要（也不设置）这个变量，本地开发绕墙联调时才有用。
 */
async function makeConnection(rpc: string): Promise<Connection> {
  const proxy = process.env.SOLANA_FETCH_PROXY;
  if (!proxy) return new Connection(rpc, 'confirmed');
  const { ProxyAgent, fetch } = await import('undici');
  const dispatcher = new ProxyAgent(proxy);
  const undiciFetch = fetch as unknown as FetchFn;
  return new Connection(rpc, {
    commitment: 'confirmed',
    fetch: (input, init) => undiciFetch(input, Object.assign({}, init, { dispatcher })),
  });
}

const u64 = (b: Buffer, off: number) => Number(b.readBigUInt64LE(off));

/** 从 Token-2022 mint 账户里取出 metadata 的 uri（兜底：在原始字节里正则找 URL）。 */
function uriFromMint(data: Buffer): string {
  const s = data.toString('utf8');
  const m = s.match(/https?:\/\/[^\s"'\x00-\x1f\\]+/);
  return m ? m[0] : '';
}

/**
 * Token-2022 的 Metadata 扩展：name / symbol / uri 直接写在 mint 账户里。
 * 布局：82 字节 mint 基础态 → 1 字节 account_type(1=Mint) → 若干 TLV（type u16, len u16, body）。
 * TokenMetadata 的 type = 18，body = updateAuthority(32) mint(32) name symbol uri，三个字符串各带 u32 长度前缀。
 */
function metadataFromMint(data: Buffer): { name: string; symbol: string; uri: string } {
  const fallback = { name: '', symbol: '', uri: '' };
  try {
    if (data.length < 83 || data[82] !== 1) return { ...fallback, uri: uriFromMint(data) };
    let off = 83;
    while (off + 4 <= data.length) {
      const type = data.readUInt16LE(off);
      const len = data.readUInt16LE(off + 2);
      const body = off + 4;
      if (type === 18 && body + 64 <= data.length) {
        let p = body + 64; // 跳过 updateAuthority + mint
        const str = () => {
          const n = data.readUInt32LE(p);
          p += 4;
          const s = data.subarray(p, p + n).toString('utf8').replace(/\0+$/, '');
          p += n;
          return s;
        };
        return { name: str(), symbol: str(), uri: str() };
      }
      off = body + len;
    }
  } catch {
    /* 解析失败就走兜底 */
  }
  return { ...fallback, uri: uriFromMint(data) };
}

async function readMeta(uri: string): Promise<{ name: string; symbol: string; image: string; website: string; twitter: string; telegram: string }> {
  if (!uri) return { name: '', symbol: '', image: '', website: '', twitter: '', telegram: '' };
  try {
    const j = (await fetchMetadata(uri)) as { name?: string; symbol?: string; image?: string; website?: string; twitter?: string; telegram?: string };
    return { name: String(j.name ?? ''), symbol: String(j.symbol ?? ''), image: String(j.image ?? ''), website: String(j.website ?? ''), twitter: String(j.twitter ?? ''), telegram: String(j.telegram ?? '') };
  } catch {
    return { name: '', symbol: '', image: '', website: '', twitter: '', telegram: '' };
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = url.searchParams.get('net') ?? '';
  const net: NetworkId = isNetworkId(raw) ? raw : DEFAULT_NETWORK;
  const cfg = NETWORKS[net];

  const empty: PlatformPayload = {
    net,
    ok: false,
    reason: cfg.dbcConfig ? undefined : 'no dbc config for this network',
    fairMint: '',
    fairPool: '',
    dbcConfig: cfg.dbcConfig,
    threshold: 0,
    pools: [],
    solUsd: null,
    solUsdAt: null,
    stats: { launched: null, raisedSol: null, poolCount: 0, totalRaised: 0 },
    platform: {
      totalBurned: 0,
      totalDividends: 0,
      dividendRound: 0,
      fairAddedToPools: 0,
      vaults: { dividend: '', ops: '', liq: '' },
      vaultLamports: { dividend: 0, ops: 0, liq: 0 },
      fairCurveBound: false,
    },
    fetchedAt: Date.now(),
  };
  if (!cfg.programId || !cfg.dbcConfig) return NextResponse.json(empty);

  if (cache && cache.key === net && Date.now() - cache.at < CACHE_TTL_MS) {
    return NextResponse.json(cache.data);
  }

  const rpc = serverRpcFor(net as NetworkId) || cfg.rpc;
  if (!rpc) throw new Error(`missing env SOLANA_RPC_${net.toUpperCase()} or HELIUS key`);
  try {
    const conn = await makeConnection(rpc);
    const client = new DynamicBondingCurveClient(conn, 'confirmed');
    const flpId = new PublicKey(flpProgramId(net));
    const dbcConfig = new PublicKey(cfg.dbcConfig);

    // ---- 平台配置（母币 mint / 累计销毁 / 累计分红 / 三个金库）----
    const [configPda] = PublicKey.findProgramAddressSync([Buffer.from('config')], flpId);
    const configInfo = await conn.getAccountInfo(configPda);
    let fairMint = '';
    const platform: PlatformPayload['platform'] = {
      totalBurned: 0,
      totalDividends: 0,
      dividendRound: 0,
      fairAddedToPools: 0,
      vaults: { dividend: '', ops: '', liq: '' },
      vaultLamports: { dividend: 0, ops: 0, liq: 0 },
      fairCurveBound: false,
    };
    if (configInfo) {
      const b = Buffer.from(configInfo.data);
      fairMint = new PublicKey(b.subarray(8, 40)).toBase58();
      platform.dividendRound = u64(b, 139);
      platform.fairAddedToPools = 0; // 字段已从 Config 移除，UI 未使用
      platform.totalDividends = u64(b, 147);
      platform.totalBurned = u64(b, 155);
      platform.fairCurveBound = !new PublicKey(b.subarray(259, 291)).equals(PublicKey.default);
      const divPda = PublicKey.findProgramAddressSync([Buffer.from('dividend_vault')], flpId)[0];
      const opsPda = PublicKey.findProgramAddressSync([Buffer.from('ops_vault')], flpId)[0];
      const liqPda = PublicKey.findProgramAddressSync([Buffer.from('liq_vault')], flpId)[0];
      platform.vaults = { dividend: divPda.toBase58(), ops: opsPda.toBase58(), liq: liqPda.toBase58() };
      const [dv, ov, lv] = await Promise.all([
        conn.getAccountInfo(divPda),
        conn.getAccountInfo(opsPda),
        conn.getAccountInfo(liqPda),
      ]);
      platform.vaultLamports = {
        dividend: dv?.lamports ?? 0,
        ops: ov?.lamports ?? 0,
        liq: lv?.lamports ?? 0,
      };
    }

    // ---- 统计账户 ----
    let launched: number | null = null;
    let raisedSol: number | null = null;
    if (cfg.statsPda) {
      const si = await conn.getAccountInfo(new PublicKey(cfg.statsPda));
      if (si) {
        const b = Buffer.from(si.data);
        launched = u64(b, 8);
        raisedSol = u64(b, 16) / 1e9;
      }
    }

    // ---- 该 config 下的所有曲线池 ----
    const accs = await conn.getProgramAccounts(DBC_PROGRAM_ID, {
      filters: [{ dataSize: DBC_POOL_SIZE }, { memcmp: { offset: 72, bytes: dbcConfig.toBase58() } }],
    });

    const cfgState = await client.state.getPoolConfig(dbcConfig).catch(() => null);
    const threshold = cfgState ? Number(cfgState.migrationQuoteThreshold?.toString?.() ?? 0) : 0;

    // SOL/USD 汇率（24h 一次），拿不到就只显示 SOL
    const solUsdStarted = Date.now();
    const solUsd = await getSolUsd();

    const pools: PoolCard[] = [];
    for (const acc of accs) {
      const b = Buffer.from(acc.account.data);
      const mint = new PublicKey(b.subarray(136, 168));
      const creator = new PublicKey(b.subarray(104, 136));
      const st = await client.state.getPool(acc.pubkey).catch(() => null);
      if (!st) continue;
      const ps = st.poolState;
      const quoteReserve = Number(ps.quoteReserve?.toString?.() ?? 0);
      const baseReserve = Number(ps.baseReserve?.toString?.() ?? 0);
      const activationPoint = Number(ps.activationPoint?.toString?.() ?? 0);

      const mintInfo = await conn.getAccountInfo(mint);
      const mintData = mintInfo ? Buffer.from(mintInfo.data) : null;
      // name / symbol 直接从 mint 的 Metadata 扩展里读；uri 指向的 JSON 只是图片来源
      const md = mintData ? metadataFromMint(mintData) : { name: '', symbol: '', uri: '' };
      const meta = await readMeta(md.uri);

      // SPL mint 布局：supply 在 36..44（u64 LE），decimals 在 44。模板固定 6 位，但不写死，读链上为准。
      const mintDecimals = mintData && mintData.length >= 45 ? mintData[44] : 6;
      const mintSupply = mintData && mintData.length >= 44 ? Number(mintData.readBigUInt64LE(36)) : 0;

      const decimals = mintDecimals;
      const wholeBase = baseReserve / 10 ** decimals;
      // 曲线阶段价格＝边际价 (sqrtPrice/2^64)^2 × 小数位差（SDK helper）。储备比 quoteReserve/baseReserve
      // 只在毕业后 DAMM 恒定乘积池才等于现货价（下方迁移分支覆盖）；曲线阶段用储备比会在 0% 进度算出≈0，
      // 与链上起始价不符（2026-12-05 修复）。
      const migratedNow = Number(ps.isMigrated?.toString?.() ?? 0) === 1;
      const priceSol = migratedNow
        ? (wholeBase > 0 ? quoteReserve / 1e9 / wholeBase : 0)
        : ps.sqrtPrice
          ? Number(getPriceFromSqrtPrice(ps.sqrtPrice, decimals as TokenDecimal, 9).toString())
          : 0;

      pools.push({
        pool: acc.pubkey.toBase58(),
        mint: mint.toBase58(),
        creator: creator.toBase58(),
        name: md.name || meta.name || (mint.toBase58() === fairMint ? 'FAIR' : mint.toBase58().slice(0, 6)),
        symbol: md.symbol || meta.symbol || (mint.toBase58() === fairMint ? 'FAIR' : mint.toBase58().slice(0, 4)),
        image: meta.image,
        uri: md.uri,
        quoteReserve,
        baseReserve,
        threshold,
        progress: threshold > 0 ? Math.min(1, quoteReserve / threshold) : 0,
        isMigrated: Number(ps.isMigrated?.toString?.() ?? 0) === 1,
        activationPoint,
        isMother: fairMint !== '' && mint.toBase58() === fairMint,
        priceSol,
        priceUsd: null,
        ownerConfig: cfg.dbcConfig,
        dammPool: '',
        dammQuoteReserve: null,
        supply: mintSupply,
        decimals: mintDecimals,
        website: meta.website,
        twitter: meta.twitter,
        telegram: meta.telegram,
      });
    }

    // 已迁移的池补上 DAMM v2 池地址，前端才能给出毕业后买卖入口；价格也改按池内储备算
    for (const p of pools) {
      if (!p.isMigrated) continue;
      p.dammPool = await findDammPool(conn, p.mint);
      const px = p.dammPool ? await dammPriceSol(conn, p.dammPool) : null;
      if (px && px > 0) p.priceSol = px;
      p.dammQuoteReserve = p.dammPool ? await dammQuoteReserve(conn, p.dammPool) : null;
    }
    for (const p of pools) p.priceUsd = solUsd && p.priceSol > 0 ? p.priceSol * solUsd : null;

    // 新的在前；母币钉在列表末尾之外的独立字段里，不在列表里重复
    pools.sort((a, b) => b.activationPoint - a.activationPoint);

    const motherPool = pools.find((p) => p.isMother);
    const data: PlatformPayload = {
      net,
      ok: true,
      fairMint,
      fairPool: motherPool?.pool ?? '',
      dbcConfig: cfg.dbcConfig,
      threshold,
      pools,
      solUsd,
      solUsdAt: solUsd ? solUsdStarted : null,
      stats: { launched, raisedSol, poolCount: pools.length, totalRaised: pools.reduce((s, p) => s + p.quoteReserve, 0) },
      platform,
      fetchedAt: Date.now(),
    };
    cache = { key: net, at: Date.now(), data };
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json({ ...empty, reason: (e as Error).message }, { status: 200 });
  }
}
