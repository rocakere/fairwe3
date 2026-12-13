import { Redis } from '@upstash/redis';

/**
 * /api/pools 的跨实例缓存。
 *
 * 只缓存「不可变的小对象」：每个 mint 的 metadata、每个 mint 迁移后的 DAMM v2 池地址。
 * 池子列表本身不往 Redis 塞——5,000 个池就是 MB 级，会撞上单值上限，而重扫一遍
 * 只要两次 getProgramAccounts，不值得为它付这个复杂度。
 *
 * Redis 未配置时全部降级为「只有进程内缓存」，行为与改造前一致，不会报错。
 */

export type TokenMeta = {
  name: string;
  symbol: string;
  image: string;
  website: string;
  twitter: string;
  telegram: string;
  /** 下面三项 2026-12-13 加：详情页 Links 区要能点开白皮书、审计、源码仓。 */
  whitepaper: string;
  audit: string;
  github: string;
};

/** v1 → v2：TokenMeta 多了三个字段，旧缓存对象没有它们，必须换前缀强制重抓。 */
const VERSION = 'v2';
const META_PREFIX = `fair:pools:${VERSION}:meta:`;
const DAMM_PREFIX = `fair:pools:${VERSION}:damm:`;

const MEM_TTL_MS = 24 * 60 * 60 * 1000;
const MEM_MAX = 20_000;
const CHUNK = 100;

const mem = new Map<string, { at: number; value: TokenMeta }>();

let client: Redis | null | undefined;

function redis(): Redis | null {
  if (client !== undefined) return client;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  client = url && token ? new Redis({ url, token }) : null;
  return client;
}

function chunks<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** 进程内 Map 不是 LRU，超容量时先删过期的，再删最早插入的。 */
function prune(now: number): void {
  if (mem.size <= MEM_MAX) return;
  for (const [key, value] of mem) {
    if (now - value.at > MEM_TTL_MS) mem.delete(key);
  }
  while (mem.size > MEM_MAX) {
    const oldest = mem.keys().next().value;
    if (oldest === undefined) break;
    mem.delete(oldest);
  }
}

/** 批量取 metadata：进程内 → Upstash mget → 都没有的留给调用方去抓。 */
export async function getMetaMany(mints: string[]): Promise<Map<string, TokenMeta>> {
  const out = new Map<string, TokenMeta>();
  const now = Date.now();
  const misses: string[] = [];

  for (const mint of mints) {
    const hit = mem.get(mint);
    if (hit && now - hit.at < MEM_TTL_MS) out.set(mint, hit.value);
    else misses.push(mint);
  }
  if (!misses.length) return out;

  const r = redis();
  if (!r) return out;

  for (const part of chunks(misses, CHUNK)) {
    try {
      const values = await r.mget<(TokenMeta | null)[]>(...part.map((mint) => META_PREFIX + mint));
      part.forEach((mint, i) => {
        const value = values?.[i];
        if (value && typeof value === 'object') {
          out.set(mint, value);
          mem.set(mint, { at: Date.now(), value });
        }
      });
    } catch {
      /* Redis 抖动不影响出图，下次再补 */
    }
  }

  prune(Date.now());
  return out;
}

/** 批量写 metadata：同一条 mset 命令里塞 100 个键，不为每个币单独发一次请求。 */
export async function putMetaMany(entries: Array<[string, TokenMeta]>): Promise<void> {
  if (!entries.length) return;
  const now = Date.now();
  for (const [mint, value] of entries) mem.set(mint, { at: now, value });
  prune(now);

  const r = redis();
  if (!r) return;

  for (const part of chunks(entries, CHUNK)) {
    const kv: Record<string, TokenMeta> = {};
    for (const [mint, value] of part) kv[META_PREFIX + mint] = value;
    try {
      await r.mset(kv);
    } catch {
      /* 写失败只是下次冷启动重抓一遍，不影响本次响应 */
    }
  }
}

/** 迁移后的 DAMM v2 池地址：迁移是终态，地址永远不会再变，可以永久缓存。 */
export async function getDammPoolMany(mints: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!mints.length) return out;

  const r = redis();
  if (!r) return out;

  for (const part of chunks(mints, CHUNK)) {
    try {
      const values = await r.mget<(string | null)[]>(...part.map((mint) => DAMM_PREFIX + mint));
      part.forEach((mint, i) => {
        const value = values?.[i];
        if (typeof value === 'string' && value) out.set(mint, value);
      });
    } catch {
      /* 落到 findDammPool 的进程内缓存兜底 */
    }
  }
  return out;
}

export async function putDammPoolMany(entries: Array<[string, string]>): Promise<void> {
  const valid = entries.filter(([, pool]) => Boolean(pool));
  if (!valid.length) return;

  const r = redis();
  if (!r) return;

  for (const part of chunks(valid, CHUNK)) {
    const kv: Record<string, string> = {};
    for (const [mint, pool] of part) kv[DAMM_PREFIX + mint] = pool;
    try {
      await r.mset(kv);
    } catch {
      /* 下次还会再找一遍，只是多花一次 getProgramAccounts */
    }
  }
}
