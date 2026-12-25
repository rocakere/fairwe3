import { NextResponse } from 'next/server';
import { Connection, PublicKey, type AccountInfo, type FetchFn } from '@solana/web3.js';
import { DynamicBondingCurveClient, getPriceFromSqrtPrice, TokenDecimal } from '@meteora-ag/dynamic-bonding-curve-sdk';
import { CpAmm } from '@meteora-ag/cp-amm-sdk';
import { DEFAULT_NETWORK, NETWORKS, isNetworkId, serverRpcFor, type NetworkId, type NetworkInfo } from '@/lib/networks';
import { getSolUsd } from '@/lib/sol-usd';
import { fetchMetadata } from '@/lib/safe-metadata-fetch';
import { getDammPoolMany, getMetaMany, putDammPoolMany, putMetaMany, type TokenMeta } from '@/lib/pool-cache';
import { metadataFromMint } from '@/lib/token-meta';
import { CONFIG_OFF, TOKEN_CONFIG_OFF, MINT_OFF, DIVIDEND_ROUND_OFF } from '@/lib/layout';
import { isRetiredMint, isRetiredPool } from '@/lib/retired-pools';


export const maxDuration = 30;

const WSOL = new PublicKey('So11111111111111111111111111111111111111112');

const CP_AMM_PROGRAM_ID = new PublicKey('cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG');
const CP_AMM_POOL_SIZE = 1112;
const CP_AMM_TOKEN_A_MINT_OFFSET = 168;

const CACHE_TTL_MS = 300_000;
const STALE_TTL_MS = 900_000;
const META_BUDGET_MS = 12_000;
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
  priceSol: number; // SOL per whole token
  priceUsd: number | null;
  ownerConfig: string;
  dammPool: string;
  dammQuoteReserve: number | null;
  supply: number;
  decimals: number;
  website: string;
  twitter: string;
  telegram: string;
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
  solUsd: number | null;
  solUsdAt: number | null;
  stats: { launched: number | null; raisedSol: number | null; poolCount: number; totalRaised: number; migratedCount: number };
  platform: {
    totalBurned: number;
    vaults: { dividend: string; ops: string; liq: string };
    vaultLamports: { dividend: number; ops: number; liq: number };
    opsOwner: string;
    opsOwnerLamports: number;
    totalDividends: number;
    fairCurveBound: boolean;
  };
  fetchedAt: number;
};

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


async function readMeta(uri: string): Promise<TokenMeta> {
  if (!uri) return EMPTY_META;
  try {
    const j = (await fetchMetadata(uri)) as Partial<TokenMeta> & { extensions?: Record<string, unknown> };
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

function flpProgramId(net: NetworkId): string {
  return (
    (net === 'mainnet' ? process.env.NEXT_PUBLIC_PROGRAM_ID_MAINNET : '') ||
    NETWORKS[net].programId ||
    ''
  );
}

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

  if (cache && cache.key === net && now - cache.at < CACHE_TTL_MS) {
    return json(cache.data);
  }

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
  const dbcConfig = cfg.dbcConfig ? new PublicKey(cfg.dbcConfig) : null;
  const motherConfig =
    cfg.motherDbcConfig && cfg.motherDbcConfig !== cfg.dbcConfig ? new PublicKey(cfg.motherDbcConfig) : null;

  const [configPda] = PublicKey.findProgramAddressSync([Buffer.from('config')], flpId);
  const [divPda] = PublicKey.findProgramAddressSync([Buffer.from('dividend_vault')], flpId);
  const [opsPda] = PublicKey.findProgramAddressSync([Buffer.from('ops_vault')], flpId);
  const [liqPda] = PublicKey.findProgramAddressSync([Buffer.from('liq_vault')], flpId);

  const solUsdStarted = Date.now();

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
    fairMint = new PublicKey(b.subarray(CONFIG_OFF.motherMint, CONFIG_OFF.motherMint + 32)).toBase58();
    if (fairMint === '11111111111111111111111111111111' || isRetiredMint(fairMint)) fairMint = '';
    platform.totalBurned = 0;
    platform.vaults = { dividend: divPda.toBase58(), ops: opsPda.toBase58(), liq: liqPda.toBase58() };
    platform.vaultLamports = {
      dividend: dv?.lamports ?? 0,
      ops: ov?.lamports ?? 0,
      liq: lv?.lamports ?? 0,
    };
    platform.opsOwner = new PublicKey(b.subarray(CONFIG_OFF.opsOwner, CONFIG_OFF.opsOwner + 32)).toBase58();
    platform.opsOwnerLamports = await conn
      .getBalance(new PublicKey(platform.opsOwner))
      .catch(() => 0);
  }

  let launched: number | null = null;
  let raisedSol: number | null = null;
  if (statsInfo) {
    const b = Buffer.from(statsInfo.data);
    launched = u64(b, 8);
    raisedSol = u64(b, 16) / 1e9;
  } else if (configInfo) {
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
      if (tcInfo) {
        const tb = Buffer.from(tcInfo.data);
        platform.fairCurveBound = tb.length > TOKEN_CONFIG_OFF.migrated && tb[TOKEN_CONFIG_OFF.migrated] === 1;
      }
      if (mintInfo && mintInfo.data.length >= 44) {
        const supply = Buffer.from(mintInfo.data).readBigUInt64LE(MINT_OFF.supply);
        platform.totalBurned = Math.max(0, 1_000_000_000 * 1e6 - Number(supply));
      }
    }
  }

  const threshold = cfgState ? Number(cfgState.migrationQuoteThreshold?.toString?.() ?? 0) : 0;
  const motherThreshold = motherCfgState ? Number(motherCfgState.migrationQuoteThreshold?.toString?.() ?? 0) : threshold;
  const motherKeys = new Set(motherAccs.map((a) => a.publicKey.toBase58()));

  const seen = new Set<string>();
  const rows: Array<{ key: PublicKey; ps: (typeof accs)[number]['account']['poolState'] }> = [];
  for (const acc of [...accs, ...motherAccs]) {
    const key = acc.publicKey.toBase58();
    const mint = acc.account.poolState.baseMint.toBase58();
    if (isRetiredPool(key, mint)) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ key: acc.publicKey, ps: acc.account.poolState });
  }

  const mints = Array.from(new Set(rows.map((row) => row.ps.baseMint.toBase58())));
  const mintInfos = await getMultipleAccountsInfoBatched(conn, mints.map((mint) => new PublicKey(mint)));
  const mintByMint = new Map<string, AccountInfo<Buffer> | null>();
  mints.forEach((mint, i) => mintByMint.set(mint, mintInfos[i] ?? null));

  const mdByMint = new Map<string, { name: string; symbol: string; uri: string }>();
  for (const mint of mints) {
    const info = mintByMint.get(mint);
    mdByMint.set(mint, info ? metadataFromMint(Buffer.from(info.data)) : { name: '', symbol: '', uri: '' });
  }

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

    const decimals = mintData && mintData.length >= MINT_OFF.decimals + 1 ? mintData[MINT_OFF.decimals] : 6;
    const supply = mintData && mintData.length >= MINT_OFF.supply + 8 ? Number(mintData.readBigUInt64LE(MINT_OFF.supply)) : 0;

    const wholeBase = baseReserve / 10 ** decimals;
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

  const migratedPools = pools.filter((p) => p.isMigrated);
  if (migratedPools.length) {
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
    stats: { launched, raisedSol, poolCount: pools.length, totalRaised: pools.reduce((s, p) => s + p.quoteReserve, 0), migratedCount: migratedPools.length },
    platform,
    fetchedAt: Date.now(),
  };
}
