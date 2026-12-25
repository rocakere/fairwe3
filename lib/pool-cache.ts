import { Redis } from '@upstash/redis';


export type TokenMeta = {
  name: string;
  symbol: string;
  image: string;
  website: string;
  twitter: string;
  telegram: string;
  whitepaper: string;
  audit: string;
  github: string;
};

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
    }
  }

  prune(Date.now());
  return out;
}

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
    }
  }
}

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
    }
  }
}
