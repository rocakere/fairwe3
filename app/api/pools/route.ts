import { NextResponse } from 'next/server';
import { Connection, PublicKey, type AccountInfo, type FetchFn } from '@solana/web3.js';
import { DynamicBondingCurveClient, getPriceFromSqrtPrice, TokenDecimal } from '@meteora-ag/dynamic-bonding-curve-sdk';
import { CpAmm } from '@meteora-ag/cp-amm-sdk';
import { DEFAULT_NETWORK, NETWORKS, isNetworkId, serverRpcFor, type NetworkId, type NetworkInfo } from '@/lib/networks';
import { getSolUsd } from '@/lib/sol-usd';
import { fetchMetadata } from '@/lib/safe-metadata-fetch';
import { getDammPoolMany, getMetaMany, putDammPoolMany, putMetaMany, type TokenMeta } from '@/lib/pool-cache';
import { metadataFromMint } from '@/lib/token-meta';
import { CONFIG_OFF, TOKEN_CONFIG_OFF, MINT_OFF, DISC, DIVIDEND_ROUND_OFF } from '@/lib/layout';
import { isRetiredMint, isRetiredPool } from '@/lib/retired-pools';


export const maxDuration = 30;

const WSOL = new PublicKey('So11111111111111111111111111111111111111112');

/** Meteora DAMM v2（CP-AMM）程序，毕业后池子搬到这里。 */
const CP_AMM_PROGRAM_ID = new PublicKey('cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG');
const CP_AMM_POOL_SIZE = 1112;
const CP_AMM_TOKEN_A_MINT_OFFSET = 168;

/** 进程内缓存 5 分钟：边缘缓存没命中的那些请求靠它兜住。 */
const CACHE_TTL_MS = 300_000;
/** 过期后 15 分钟内仍然先吐旧数据、后台再刷，避免用户等一次全量扫描。 */
const STALE_TTL_MS = 900_000;
/**
 * 元数据抓取的总预算：超时就先空着，下一轮刷新再补，绝不把路由拖到超时。
 * 2026-12-13：单次上限提到 8s（arweave 302 一跳实测 2.4–5.8s），预算同步提到 12s；
 * 否则并发 8 路各自慢一点，整体被 6s 预算截断，同样读不到。
 */
const META_BUDGET_MS = 12_000;
/** 抓失败的 mint 10 分钟内不再重试，防止死链每轮都拖慢刷新。 */
const META_MISS_TTL_MS = 600_000;

const CACHE_HEADER = 'public, s-maxage=300, stale-while-revalidate=600';
const NO_STORE = 'no-store';

const EMPTY_META: TokenMeta = {
  name: '', symbol: '', image: '', website: '', twitter: '', telegram: '',
  whitepaper: '', audit: '', github: '',
};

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
  /** 详情页 Links 区要能点开的三份材料（可选，缺失为空串） */
  whitepaper: string;
  audit: string;
  github: string;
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
  stats: { launched: number | null; raisedSol: number | null; poolCount: number; totalRaised: number; migratedCount: number };
  platform: {
    /** 已销毁 = 创世总量 − 当前 supply（链上可算，不靠计数器）。 */
    totalBurned: number;
    vaults: { dividend: string; ops: string; liq: string };
    vaultLamports: { dividend: number; ops: number; liq: number };
    /** 运营收款钱包（config.ops_owner，主网计划 2/3 多签）及其 SOL 余额。 */
    opsOwner: string;
    opsOwnerLamports: number;
    /** 累计分红 = 本网络全部 DividendRound.total_lamports 之和（lamports）。 */
    totalDividends: number;
    /** 母币是否已迁移（TokenConfig.migrated）。 */
    fairCurveBound: boolean;
  };
  fetchedAt: number;
};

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

// mint 元数据解析只有一份实现（lib/token-meta.ts），列表与详情页共用，避免两处 offset 漂移。

async function readMeta(uri: string): Promise<TokenMeta> {
  if (!uri) return EMPTY_META;
  try {
    const j = (await fetchMetadata(uri)) as Partial<TokenMeta> & { extensions?: Record<string, unknown> };
    // 顶层优先，extensions 兜底：站点只认顶层，但历史 JSON（含 v1）把这三项放在 extensions 里。
    const ext = (j.extensions ?? {}) as Record<string, unknown>;
    const pick = (top: unknown, key: string): string => {
      if (typeof top === 'string' && top) return top;
      const alt = ext[key];
      return typeof alt === 'string' ? alt : '';
    };
    return {
      name: String(j.name ?? ''),
      symbol: String(j.symbol ?? ''),
      image: String(j.image ?? ''),
      website: pick(j.website, 'website'),
      twitter: pick(j.twitter, 'twitter'),
      telegram: pick(j.telegram, 'telegram'),
      whitepaper: pick(j.whitepaper, 'whitepaper'),
      audit: pick(j.audit, 'audit'),
      github: pick(j.github, 'github'),
    };
  } catch {
    return EMPTY_META;
  }
}

/** `getMultipleAccounts` 每批最多 100 个键，超了要自己切。 */
async function getMultipleAccountsInfoBatched(
  conn: Connection,
  keys: PublicKey[],
  size = 100,
): Promise<Array<AccountInfo<Buffer> | null>> {
  const out: Array<AccountInfo<Buffer> | null> = [];
  for (let i = 0; i < keys.length; i += size) {
    const infos = await conn.getMultipleAccountsInfo(keys.slice(i, i + size));
    out.push(...infos);
  }
  return out;
}

/** 定长并发的 map：迁移池反查、元数据抓取都用它，避免一次性打爆 RPC。 */
async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      out[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return out;
}

/** 每个网络的 FLP 程序地址（PDA 依赖它，所以要跟着网络变）。 */
function flpProgramId(net: NetworkId): string {
  return (
    (net === 'mainnet' ? process.env.NEXT_PUBLIC_PROGRAM_ID_MAINNET : '') ||
    NETWORKS[net].programId ||
    ''
  );
}

/**
 * 元数据抓取：并发 8，总预算 6 秒，成功的一次性 mset 进 Redis。
 * 冷启动后第一轮补齐，之后基本不再产生外网请求（metadata 是不可变的）。
 */
const metaMiss = new Map<string, number>();

async function fillMeta(
  mints: string[],
  uriByMint: Map<string, string>,
  into: Map<string, TokenMeta>,
): Promise<void> {
  const now = Date.now();
  const pending = mints.filter((mint) => {
    const missAt = metaMiss.get(mint);
    return !missAt || now - missAt > META_MISS_TTL_MS;
  });
  if (!pending.length) return;

  const deadline = Date.now() + META_BUDGET_MS;
  const fresh: Array<[string, TokenMeta]> = [];
  let cursor = 0;

  const worker = async () => {
    while (cursor < pending.length && Date.now() < deadline) {
      const mint = pending[cursor++];
      const uri = uriByMint.get(mint) ?? '';
      if (!uri) continue;
      const meta = await readMeta(uri);
      if (meta.name || meta.symbol || meta.image) {
        into.set(mint, meta);
        fresh.push([mint, meta]);
      } else {
        metaMiss.set(mint, Date.now());
        if (metaMiss.size > 5000) {
          const oldest = metaMiss.keys().next().value;
          if (oldest !== undefined) metaMiss.delete(oldest);
        }
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(8, pending.length) }, worker));
  await putMetaMany(fresh);
}

const dammPoolMiss = new Map<string, { at: number; pool: string }>();

/**
 * 池身份解析（第六轮修正）：协议身份以 `TokenConfig.pool` 为唯一来源，不再取同 mint 的第一张池。
 *
 * 旧实现只按 CP-AMM 程序 + dataSize + tokenA=mint 过滤，然后取 accs[0]。公开 CP-AMM 允许
 * 同一 mint 存在多张池，返回顺序也不构成协议身份；错误地址还会进 Redis 长期缓存。
 * 现在：
 *   ① 读本网络的 TokenConfig PDA（seeds = "token_config" + mint），取 pool 字段；
 *   ② 校验这张池：owner=CP-AMM、长度 1112、另一侧必须是 WSOL、且等于规范 PDA(["pool",A,B])；
 *   ③ 只有 ① 拿不到（未迁移）时才退回扫描，但扫描结果同样要过 ②。
 * 缓存键带 network，避免跨网络串数据。
 */
/**
 * 池是不是「这个币的规范 WSOL 池」。
 *
 * 规范 DAMM v2 池地址是**四段**种子：[b"pool", 迁移配置, mintA, mintB]（cp-amm 的
 * derivePoolAddress(config, tokenA, tokenB)）。第七轮修正：这里原来只用了三段
 * [b"pool", mintA, mintB]，漏掉迁移配置 → 派生值永远对不上真池 → 毕业币在官网
 * 一律显示「没有池」，价格与流动性全空（devnet 至今无币毕业，所以一直没暴露）。
 *
 * strict=true：必须过规范地址校验（用于兜底扫描，防止挂到别人用另一张 config 建的池上）。
 * strict=false：只用 owner / 长度 / 交易对判定（用于以 TokenConfig.pool 为身份来源的路径，
 * 那个地址已经是链上合约写的，展示层不需要再自证一次）。
 * 该网络没配迁移配置时无法派生，strict 路径直接拒（宁可不显示，也不显示错池）。
 */
async function isCanonicalWsolPool(
  conn: Connection,
  poolPk: PublicKey,
  mint: string,
  dammConfig: string,
  strict: boolean,
): Promise<boolean> {
  const info = await conn.getAccountInfo(poolPk, 'confirmed');
  if (!info || !info.owner.equals(CP_AMM_PROGRAM_ID) || info.data.length !== CP_AMM_POOL_SIZE) return false;
  const d = info.data;
  const mintA = new PublicKey(d.subarray(CP_AMM_TOKEN_A_MINT_OFFSET, CP_AMM_TOKEN_A_MINT_OFFSET + 32));
  const mintB = new PublicKey(d.subarray(CP_AMM_TOKEN_A_MINT_OFFSET + 32, CP_AMM_TOKEN_A_MINT_OFFSET + 64));
  const pairOk = (mintA.toBase58() === mint && mintB.equals(WSOL)) || (mintB.toBase58() === mint && mintA.equals(WSOL));
  if (!pairOk) return false;
  if (!strict) return true;
  if (!dammConfig) return false;
  let cfgPk: PublicKey;
  try {
    cfgPk = new PublicKey(dammConfig);
  } catch {
    return false;
  }
  // 两个 mint 的先后不假设（合约侧同样两种顺序都认）。
  const derive = (first: PublicKey, second: PublicKey) =>
    PublicKey.findProgramAddressSync(
      [Buffer.from('pool'), cfgPk.toBuffer(), first.toBuffer(), second.toBuffer()],
      CP_AMM_PROGRAM_ID,
    )[0];
  return derive(mintA, mintB).equals(poolPk) || derive(mintB, mintA).equals(poolPk);
}

async function findDammPool(
  conn: Connection,
  mint: string,
  net: NetworkId,
  fairProgram: string,
  dammConfig: string,
): Promise<string> {
  const key = `${net}:${mint}`;
  const hit = dammPoolMiss.get(key);
  if (hit && Date.now() - hit.at < 300_000) return hit.pool;
  try {
    // ① TokenConfig.pool 是唯一身份来源
    if (fairProgram) {
      const program = new PublicKey(fairProgram);
      const [tcPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('token_config'), new PublicKey(mint).toBuffer()], program);
      const tc = await conn.getAccountInfo(tcPda, 'confirmed');
      if (tc && tc.owner.equals(program) && tc.data.length >= TOKEN_CONFIG_OFF.pool + 32) {
        const poolPk = new PublicKey(tc.data.subarray(TOKEN_CONFIG_OFF.pool, TOKEN_CONFIG_OFF.pool + 32));
        if (!poolPk.equals(PublicKey.default) && (await isCanonicalWsolPool(conn, poolPk, mint, dammConfig, false))) {
          dammPoolMiss.set(key, { at: Date.now(), pool: poolPk.toBase58() });
          return poolPk.toBase58();
        }
      }
    }
    // ② 兜底扫描：结果必须过规范地址校验（含迁移配置那一段），不再盲取 accs[0]。
    //    该网络没配迁移配置时无法派生，直接放弃扫描——宁可不显示，也不显示错池。
    if (!dammConfig) {
      dammPoolMiss.set(key, { at: Date.now(), pool: '' });
      return '';
    }
    const accs = await conn.getProgramAccounts(CP_AMM_PROGRAM_ID, {
      filters: [
        { dataSize: CP_AMM_POOL_SIZE },
        { memcmp: { offset: CP_AMM_TOKEN_A_MINT_OFFSET, bytes: mint } },
      ],
      dataSlice: { offset: 0, length: 0 },
    });
    for (const a of accs) {
      if (await isCanonicalWsolPool(conn, a.pubkey, mint, dammConfig, true)) {
        const pool = a.pubkey.toBase58();
        dammPoolMiss.set(key, { at: Date.now(), pool });
        return pool;
      }
    }
    dammPoolMiss.set(key, { at: Date.now(), pool: '' });
    return '';
  } catch {
    return '';
  }
}

type DammState = { at: number; priceSol: number; wsol: number };

/**
 * 一次 fetchPoolState 同时给价格和流动性。
 * 改造前这两条走的是两次独立请求，而且流动性读的是金库余额、价格读的是池内储备，
 * 极端情况下两者对不上——现在统一以池内储备为准，价格与流动性必然自洽。
 */
const dammStateCache = new Map<string, DammState>();
const DAMM_STATE_TTL_MS = 60_000;

async function readDammState(cpamm: CpAmm, pool: string, baseDecimals: number): Promise<DammState | null> {
  const hit = dammStateCache.get(pool);
  if (hit && Date.now() - hit.at < DAMM_STATE_TTL_MS) return hit;
  try {
    const st = await cpamm.fetchPoolState(new PublicKey(pool));
    const aIsWsol = st.tokenAMint.equals(WSOL);
    const wsol = Number((aIsWsol ? st.tokenAAmount : st.tokenBAmount).toString());
    const tok = Number((aIsWsol ? st.tokenBAmount : st.tokenAAmount).toString());
    const priceSol = tok > 0 ? wsol / 1e9 / (tok / 10 ** baseDecimals) : 0;
    const value = { at: Date.now(), priceSol, wsol };
    dammStateCache.set(pool, value);
    if (dammStateCache.size > 2000) {
      const oldest = dammStateCache.keys().next().value;
      if (oldest !== undefined) dammStateCache.delete(oldest);
    }
    return value;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = url.searchParams.get('net') ?? '';
  const net: NetworkId = isNetworkId(raw) ? raw : DEFAULT_NETWORK;
  const cfg = NETWORKS[net];

  if (!cfg.programId) {
    return json(emptyPayload(net, cfg));
  }

  const now = Date.now();

  // 新鲜：直接吐
  if (cache && cache.key === net && now - cache.at < CACHE_TTL_MS) {
    return json(cache.data);
  }

  // 过期但还在宽限期内：先吐旧的，后台补一份新的，用户不等
  if (cache && cache.key === net && now - cache.at < STALE_TTL_MS) {
    void refresh(net, cfg).catch(() => {});
    return json(cache.data);
  }

  try {
    return json(await refresh(net, cfg));
  } catch (e) {
    return NextResponse.json(
      { ...emptyPayload(net, cfg), reason: (e as Error).message },
      { status: 200, headers: { 'Cache-Control': NO_STORE } },
    );
  }
}

let cache: { key: string; at: number; data: PlatformPayload } | null = null;
let inflight: { key: string; p: Promise<PlatformPayload> } | null = null;

/** 同一实例同一网络只允许一笔刷新在飞，防止冷启动瞬间并发请求各自全量扫一遍。 */
function refresh(key: string, cfg: NetworkInfo): Promise<PlatformPayload> {
  if (inflight && inflight.key === key) return inflight.p;

  const slot: { key: string; p: Promise<PlatformPayload> } = {
    key,
    p: Promise.resolve() as unknown as Promise<PlatformPayload>,
  };
  slot.p = buildPayload(key as NetworkId, cfg)
    .then((data) => {
      cache = { key, at: Date.now(), data };
      return data;
    })
    .finally(() => {
      if (inflight === slot) inflight = null;
    });
  inflight = slot;
  return slot.p;
}

function json(data: PlatformPayload) {
  return NextResponse.json(data, { headers: { 'Cache-Control': CACHE_HEADER } });
}

function emptyPayload(net: NetworkId, cfg: NetworkInfo): PlatformPayload {
  return {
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
    stats: { launched: null, raisedSol: null, poolCount: 0, totalRaised: 0, migratedCount: 0 },
    platform: {
      totalBurned: 0,
      vaults: { dividend: '', ops: '', liq: '' },
      vaultLamports: { dividend: 0, ops: 0, liq: 0 },
      opsOwner: '',
      opsOwnerLamports: 0,
      totalDividends: 0,
      fairCurveBound: false,
    },
    fetchedAt: Date.now(),
  };
}

async function buildPayload(net: NetworkId, cfg: NetworkInfo): Promise<PlatformPayload> {
  const rpc = serverRpcFor(net) || cfg.rpc;
  if (!rpc) throw new Error(`missing env SOLANA_RPC_${net.toUpperCase()} or HELIUS key`);

  const conn = await makeConnection(rpc);
  const client = new DynamicBondingCurveClient(conn, 'confirmed');
  const flpId = new PublicKey(flpProgramId(net));
  // 主网正式发币配置待放行：没有 DBC config 时仍要读链上 Config / 金库 / ops_owner / 累计分红，
  // 否则首页会退回前端常量、运营多签栏为空。池子相关查询在 dbcConfig 为空时跳过。
  const dbcConfig = cfg.dbcConfig ? new PublicKey(cfg.dbcConfig) : null;
  // 母币池挂独立 MOTHER config；与子币同表时（devnet）为 null，避免重复查询。
  const motherConfig =
    cfg.motherDbcConfig && cfg.motherDbcConfig !== cfg.dbcConfig ? new PublicKey(cfg.motherDbcConfig) : null;

  const [configPda] = PublicKey.findProgramAddressSync([Buffer.from('config')], flpId);
  const [divPda] = PublicKey.findProgramAddressSync([Buffer.from('dividend_vault')], flpId);
  const [opsPda] = PublicKey.findProgramAddressSync([Buffer.from('ops_vault')], flpId);
  const [liqPda] = PublicKey.findProgramAddressSync([Buffer.from('liq_vault')], flpId);

  const solUsdStarted = Date.now();

  // 平台配置、三个金库、统计账户、池子列表、config 参数、汇率、累计分红 —— 全部并行。
  // DividendRound 账户固定 82 字节，dataSlice 只取 total_lamports（偏移 48），避免拉全量账户。
  const [configInfo, statsInfo, dv, ov, lv, accs, cfgState, solUsd, motherAccs, motherCfgState, roundAccs] = await Promise.all([
    conn.getAccountInfo(configPda),
    cfg.statsPda ? conn.getAccountInfo(new PublicKey(cfg.statsPda)) : Promise.resolve(null),
    conn.getAccountInfo(divPda),
    conn.getAccountInfo(opsPda),
    conn.getAccountInfo(liqPda),
    dbcConfig ? client.state.getPoolsByConfig(dbcConfig) : Promise.resolve([]),
    dbcConfig ? client.state.getPoolConfig(dbcConfig).catch(() => null) : Promise.resolve(null),
    getSolUsd(),
    motherConfig ? client.state.getPoolsByConfig(motherConfig) : Promise.resolve([]),
    motherConfig ? client.state.getPoolConfig(motherConfig).catch(() => null) : Promise.resolve(null),
    conn.getProgramAccounts(flpId, {
      filters: [{ dataSize: 82 }],
      dataSlice: { offset: DIVIDEND_ROUND_OFF.totalLamports, length: 8 },
    }).catch(() => []),
  ]);

  const totalDividends = roundAccs.reduce((sum, a) => {
    const d = Buffer.from(a.account.data);
    return sum + (d.length >= 8 ? d.readBigUInt64LE(0) : 0n);
  }, 0n);

  let fairMint = '';
  const platform: PlatformPayload['platform'] = {
    totalBurned: 0,
    vaults: { dividend: '', ops: '', liq: '' },
    vaultLamports: { dividend: 0, ops: 0, liq: 0 },
    opsOwner: '',
    opsOwnerLamports: 0,
    totalDividends: Number(totalDividends),
    fairCurveBound: false,
  };

  if (configInfo) {
    const b = Buffer.from(configInfo.data);
    // v1 Config 布局（state.rs 字段顺序）：admin 8..40、pending_admin 40..72、mother_mint 72..104。
    // 版本0 这里是 admin 在 8..40，照抄会把 admin 钱包当成母币显示（2026-12-09 修）。
    fairMint = new PublicKey(b.subarray(CONFIG_OFF.motherMint, CONFIG_OFF.motherMint + 32)).toBase58();
    // 防御：即便配置误指旧 mint，也绝不把它当官方 FAIR 展示。
    if (fairMint === '11111111111111111111111111111111' || isRetiredMint(fairMint)) fairMint = '';
    // v1 没有累计分红/加池计数器，也不再返回这两个恒 0 的字段（C8）。
    platform.totalBurned = 0;
    platform.vaults = { dividend: divPda.toBase58(), ops: opsPda.toBase58(), liq: liqPda.toBase58() };
    platform.vaultLamports = {
      dividend: dv?.lamports ?? 0,
      ops: ov?.lamports ?? 0,
      liq: lv?.lamports ?? 0,
    };
    // 运营收款钱包：config.ops_owner（偏移见 lib/layout.ts）。主网是多签，
    // devnet 是热钥 —— 只读地址与余额，不改任何东西。
    platform.opsOwner = new PublicKey(b.subarray(CONFIG_OFF.opsOwner, CONFIG_OFF.opsOwner + 32)).toBase58();
    platform.opsOwnerLamports = await conn
      .getBalance(new PublicKey(platform.opsOwner))
      .catch(() => 0);
  }

  let launched: number | null = null;
  let raisedSol: number | null = null;
  if (statsInfo) {
    // 旧世界（有独立 stats 账户）沿用老布局。
    const b = Buffer.from(statsInfo.data);
    launched = u64(b, 8);
    raisedSol = u64(b, 16) / 1e9;
  } else if (configInfo) {
    // 六号世界起：发币数在 config.token_count（含母币），销毁量按母币实际供应反推，
    // 母币是否已迁移读它自己的 TokenConfig.migrated（旧 v0 的 fair_curve_bound 已不存在）。
    const b = Buffer.from(configInfo.data);
    const tokenCount =
      b.length >= CONFIG_OFF.tokenCount + 8 ? Number(b.readBigUInt64LE(CONFIG_OFF.tokenCount)) : 0;
    launched = Math.max(0, tokenCount - 1);
    raisedSol = null;
    if (fairMint) {
      const mintPk = new PublicKey(fairMint);
      const [motherTc] = PublicKey.findProgramAddressSync(
        [Buffer.from('token_config'), mintPk.toBuffer()],
        flpId,
      );
      const [tcInfo, mintInfo] = await Promise.all([
        conn.getAccountInfo(motherTc, 'confirmed'),
        conn.getAccountInfo(mintPk, 'confirmed'),
      ]);
      // TokenConfig.migrated 在 548 字节处（8 判别器 + 字段顺序，见 state.rs）。
      if (tcInfo) {
        const tb = Buffer.from(tcInfo.data);
        platform.fairCurveBound = tb.length > TOKEN_CONFIG_OFF.migrated && tb[TOKEN_CONFIG_OFF.migrated] === 1;
      }
      // 创世总量 1e9 × 1e6；当前供应少掉的部分就是已销毁（配送进黑洞／burn_buyback）。
      if (mintInfo && mintInfo.data.length >= 44) {
        const supply = Buffer.from(mintInfo.data).readBigUInt64LE(MINT_OFF.supply);
        platform.totalBurned = Math.max(0, 1_000_000_000 * 1e6 - Number(supply));
      }
    }
  }

  const threshold = cfgState ? Number(cfgState.migrationQuoteThreshold?.toString?.() ?? 0) : 0;
  const motherThreshold = motherCfgState ? Number(motherCfgState.migrationQuoteThreshold?.toString?.() ?? 0) : threshold;
  const motherKeys = new Set(motherAccs.map((a) => a.publicKey.toBase58()));

  // getPoolsByConfig 会把 virtualPool 与 transferHookPool 两路都返回；按 pubkey 去重，
  // 避免极端情况下同一个池子出现两次。母子两张 config 的池合并（否则切子币 config 丢母币）。
  const seen = new Set<string>();
  const rows: Array<{ key: PublicKey; ps: (typeof accs)[number]['account']['poolState'] }> = [];
  for (const acc of [...accs, ...motherAccs]) {
    const key = acc.publicKey.toBase58();
    const mint = acc.account.poolState.baseMint.toBase58();
    // 2026-12-18：误建主网旧池/旧 mint 永久废弃；一旦主网母 config 启用，
    // getPoolsByConfig 会把它扫出来，必须在这里 fail-closed 拦掉，绝不展示。
    if (isRetiredPool(key, mint)) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ key: acc.publicKey, ps: acc.account.poolState });
  }

  // mint 账户（供应量 / 精度 / Token-2022 metadata 扩展）批量读，100 个一批。
  const mints = Array.from(new Set(rows.map((row) => row.ps.baseMint.toBase58())));
  const mintInfos = await getMultipleAccountsInfoBatched(conn, mints.map((mint) => new PublicKey(mint)));
  const mintByMint = new Map<string, AccountInfo<Buffer> | null>();
  mints.forEach((mint, i) => mintByMint.set(mint, mintInfos[i] ?? null));

  const mdByMint = new Map<string, { name: string; symbol: string; uri: string }>();
  for (const mint of mints) {
    const info = mintByMint.get(mint);
    mdByMint.set(mint, info ? metadataFromMint(Buffer.from(info.data)) : { name: '', symbol: '', uri: '' });
  }

  // metadata json：进程内 / Redis 命中的直接用，缺的按预算并发补，补齐后 mset 回 Redis。
  const metaByMint = await getMetaMany(mints);
  const uriByMint = new Map<string, string>();
  const pending: string[] = [];
  for (const mint of mints) {
    if (metaByMint.has(mint)) continue;
    const uri = mdByMint.get(mint)?.uri ?? '';
    if (!uri) continue;
    uriByMint.set(mint, uri);
    pending.push(mint);
  }
  await fillMeta(pending, uriByMint, metaByMint);

  const pools: PoolCard[] = rows.map(({ key, ps }) => {
    const mint = ps.baseMint.toBase58();
    const creator = ps.creator.toBase58();
    const quoteReserve = Number(ps.quoteReserve?.toString?.() ?? 0);
    const baseReserve = Number(ps.baseReserve?.toString?.() ?? 0);
    const activationPoint = Number(ps.activationPoint?.toString?.() ?? 0);

    const mintInfo = mintByMint.get(mint);
    const mintData = mintInfo?.data ? Buffer.from(mintInfo.data) : null;
    const md = mdByMint.get(mint) ?? { name: '', symbol: '', uri: '' };
    const meta = metaByMint.get(mint) ?? EMPTY_META;

    // SPL mint 布局：supply 在 36..44（u64 LE），decimals 在 44。模板固定 6 位，但不写死，读链上为准。
    const decimals = mintData && mintData.length >= MINT_OFF.decimals + 1 ? mintData[MINT_OFF.decimals] : 6;
    const supply = mintData && mintData.length >= MINT_OFF.supply + 8 ? Number(mintData.readBigUInt64LE(MINT_OFF.supply)) : 0;

    const wholeBase = baseReserve / 10 ** decimals;
    // 曲线阶段价格＝边际价 (sqrtPrice/2^64)^2 × 小数位差（SDK helper）。储备比 quoteReserve/baseReserve
    // 只在毕业后 DAMM 恒定乘积池才等于现货价（下方迁移分支覆盖）；曲线阶段用储备比会在 0% 进度算出≈0，
    // 与链上起始价不符（2026-12-05 修复）。
    const migrated = Number(ps.isMigrated?.toString?.() ?? 0) === 1;
    const priceSol = migrated
      ? (wholeBase > 0 ? quoteReserve / 1e9 / wholeBase : 0)
      : ps.sqrtPrice
        ? Number(getPriceFromSqrtPrice(ps.sqrtPrice, decimals as TokenDecimal, 9).toString())
        : 0;

    return {
      pool: key.toBase58(),
      mint,
      creator,
      name: md.name || meta.name || (mint === fairMint ? 'FAIR' : mint.slice(0, 6)),
      symbol: md.symbol || meta.symbol || (mint === fairMint ? 'FAIR' : mint.slice(0, 4)),
      image: meta.image,
      uri: md.uri,
      quoteReserve,
      baseReserve,
      threshold: motherKeys.has(key.toBase58()) ? motherThreshold : threshold,
      progress: (motherKeys.has(key.toBase58()) ? motherThreshold : threshold) > 0
        ? Math.min(1, quoteReserve / (motherKeys.has(key.toBase58()) ? motherThreshold : threshold))
        : 0,
      isMigrated: migrated,
      activationPoint,
      isMother: fairMint !== '' && mint === fairMint,
      priceSol,
      priceUsd: null,
      ownerConfig: motherKeys.has(key.toBase58()) ? (cfg.motherDbcConfig || cfg.dbcConfig) : cfg.dbcConfig,
      dammPool: '',
      dammQuoteReserve: null,
      supply,
      decimals,
      website: meta.website,
      twitter: meta.twitter,
      telegram: meta.telegram,
      whitepaper: meta.whitepaper,
      audit: meta.audit,
      github: meta.github,
    };
  });

  // C5：creator 改从 TokenConfig 读。发币完成时曲线池的 creator 已经转给 token_config PDA，
  // 直接拿 ps.creator 当「创建者」显示出来的是合约账户，不是发币人。
  if (pools.length) {
    const tcPdas = pools.map((p) =>
      PublicKey.findProgramAddressSync([Buffer.from('token_config'), new PublicKey(p.mint).toBuffer()], flpId)[0],
    );
    const tcInfos = await conn.getMultipleAccountsInfo(tcPdas, 'confirmed');
    pools.forEach((p, i) => {
      const info = tcInfos[i];
      if (!info || info.data.length < TOKEN_CONFIG_OFF.creator + 32) return;
      const owner = new PublicKey(
        Buffer.from(info.data).subarray(TOKEN_CONFIG_OFF.creator, TOKEN_CONFIG_OFF.creator + 32),
      );
      if (!owner.equals(PublicKey.default)) p.creator = owner.toBase58();
    });
  }

  // 已迁移的池补上 DAMM v2 池地址，前端才能给出毕业后买卖入口；价格也改按池内储备算
  const migratedPools = pools.filter((p) => p.isMigrated);
  if (migratedPools.length) {
    // 缓存键带 network（第六轮 P1-02）：同一个 mint 在不同网络可能是不同的池，
    // 旧的无命名空间键会让 devnet 的地址渲染到主网页面上。
    const ck = (m: string) => `${net}:${m}`;
    const known = await getDammPoolMany(migratedPools.map((p) => ck(p.mint)));
    const cpamm = new CpAmm(conn);
    const found: Array<[string, string]> = [];

    await mapWithConcurrency(migratedPools, 5, async (p) => {
      let dammPool = known.get(ck(p.mint)) ?? '';
      if (!dammPool) {
        dammPool = await findDammPool(conn, p.mint, net, flpId.toBase58(), cfg.dammConfig);
        if (dammPool) found.push([ck(p.mint), dammPool]);
      }
      p.dammPool = dammPool;
      if (!dammPool) return;

      const state = await readDammState(cpamm, dammPool, p.decimals);
      if (!state) return;
      if (state.priceSol > 0) p.priceSol = state.priceSol;
      p.dammQuoteReserve = state.wsol;
    });

    await putDammPoolMany(found);
  }

  for (const p of pools) p.priceUsd = solUsd && p.priceSol > 0 ? p.priceSol * solUsd : null;

  // 新的在前；母币钉在列表末尾之外的独立字段里，不在列表里重复
  pools.sort((a, b) => b.activationPoint - a.activationPoint);

  const motherPool = pools.find((p) => p.isMother);
  return {
    net,
    ok: true,
    fairMint,
    fairPool: motherPool?.pool ?? '',
    dbcConfig: cfg.dbcConfig,
    threshold,
    pools,
    solUsd,
    solUsdAt: solUsd ? solUsdStarted : null,
    // migratedCount：连续 3 天 ≥150 即触发上 Redis 缓存的观测指标（OPS 容量预案）。
    stats: { launched, raisedSol, poolCount: pools.length, totalRaised: pools.reduce((s, p) => s + p.quoteReserve, 0), migratedCount: migratedPools.length },
    platform,
    fetchedAt: Date.now(),
  };
}
