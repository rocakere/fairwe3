import { Redis } from '@upstash/redis';

/** 客户端 IP：Vercel/反代头优先，缺失时归入 local 桶（仍受限流）。 */
export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'local';
}

const mem = new Map<string, { count: number; resetAt: number }>();

/** 按 IP 限流：Upstash 优先（跨实例一致），未配置时回退进程内 Map（带容量清理）。 */
export async function rateLimited(key: string, max: number, windowSec: number): Promise<boolean> {
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const redis = Redis.fromEnv();
      const k = `fair:api:rate:${key}`;
      const count = await redis.incr(k);
      if (count === 1) await redis.expire(k, windowSec);
      return count > max;
    } catch {
      /* Redis 抖动时回退内存桶，绝不放行无限流 */
    }
  }
  const now = Date.now();
  if (mem.size > 5000) for (const [k, v] of mem) if (v.resetAt <= now) mem.delete(k);
  const rec = mem.get(key);
  if (!rec || rec.resetAt <= now) {
    mem.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return false;
  }
  rec.count += 1;
  return rec.count > max;
}

/** 同源校验：浏览器跨源请求（Origin 与本页不一致）直接拒；无 Origin 的非浏览器调用放行但仍限流。 */
export function crossOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    return origin !== new URL(req.url).origin;
  } catch {
    return true;
  }
}

/** 读 body 并限制字节数；超限返回 null。 */
export async function bodyLimited(req: Request, maxBytes: number): Promise<string | null> {
  const text = await req.text();
  return text.length > maxBytes ? null : text;
}

/** 简易 LRU 上限：Map 超容量时删最旧插入键，防无界增长。 */
export function capMap<V>(map: Map<string, V>, max: number): void {
  while (map.size > max) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}