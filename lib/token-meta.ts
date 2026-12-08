import { Connection, PublicKey } from '@solana/web3.js';
import { fetchMetadata } from '@/lib/safe-metadata-fetch';
import { DEFAULT_NETWORK, serverRpcFor, type NetworkId } from '@/lib/networks';

export type TokenMeta = {
  name: string;
  symbol: string;
  image: string;
  description: string;
  uri: string;
};

const CACHE_TTL_MS = 10 * 60_000;
const CACHE_MAX = 500;
const cache = new Map<string, { at: number; value: TokenMeta | null }>();

/** 从 Token-2022 mint 账户里取出 metadata 的 uri（兜底：在原始字节里正则找 URL）。 */
export function uriFromMint(data: Buffer): string {
  const s = data.toString('utf8');
  const m = s.match(/https?:\/\/[^\s"'\x00-\x1f\\]+/);
  return m ? m[0] : '';
}

/**
 * Token-2022 mint 账户布局（实测 409 字节的 DBC mint）：
 * 前 165 字节是 base 区（82 字节 mint + 83 字节填充），offset 165 = account_type(1=Mint)，
 * 扩展 TLV 从 166 起（type u16, len u16, body）。
 * 18 = MetadataPointer，19 = TokenMetadata；TokenMetadata body = updateAuthority(32) mint(32) name symbol uri（各带 u32 长度前缀）。
 */
export function metadataFromMint(data: Buffer): { name: string; symbol: string; uri: string } {
  const fallback = { name: '', symbol: '', uri: '' };
  try {
    if (data.length < 167 || data[165] !== 1) return { ...fallback, uri: uriFromMint(data) };
    let off = 166;
    while (off + 4 <= data.length) {
      const type = data.readUInt16LE(off);
      const len = data.readUInt16LE(off + 2);
      const body = off + 4;
      if (type === 19 && body + 64 <= data.length) {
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

async function readTokenMeta(mint: string, net: NetworkId): Promise<TokenMeta | null> {
  let pk: PublicKey;
  try {
    pk = new PublicKey(mint);
  } catch {
    return null;
  }
  const rpc = serverRpcFor(net);
  if (!rpc) return null;

  const conn = new Connection(rpc, 'confirmed');
  const info = await conn.getAccountInfo(pk, 'confirmed');
  if (!info) return null;

  const parsed = metadataFromMint(Buffer.from(info.data));
  let image = '';
  let description = '';
  if (parsed.uri) {
    try {
      const j = (await fetchMetadata(parsed.uri)) as { image?: string; description?: string };
      image = String(j.image ?? '');
      description = String(j.description ?? '');
    } catch {
      /* uri 指向的 JSON 拿不到不影响标题 */
    }
  }

  if (!parsed.name && !parsed.symbol) return null;
  return { name: parsed.name, symbol: parsed.symbol, image, description, uri: parsed.uri };
}

/** 服务端读取某个 mint 的链上 metadata（带 10 分钟进程内缓存），失败返回 null。 */
export async function getTokenMeta(
  mint: string,
  net: NetworkId = DEFAULT_NETWORK,
): Promise<TokenMeta | null> {
  const key = `${net}:${mint}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  const value = await readTokenMeta(mint, net).catch(() => null);
  if (cache.size >= CACHE_MAX) cache.clear();
  cache.set(key, { at: Date.now(), value });
  return value;
}

/** 只允许可信图床作为分享图来源，避免把任意 URL 塞进服务端渲染。 */
export function safeImageUrl(raw: string): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    const ok =
      host === 'arweave.net' ||
      host === 'www.arweave.net' ||
      host === 'ipfs.io' ||
      host === 'gateway.pinata.cloud' ||
      host === 'cf-ipfs.com' ||
      host.endsWith('.public.blob.vercel-storage.com');
    return ok ? url.toString() : null;
  } catch {
    return null;
  }
}
