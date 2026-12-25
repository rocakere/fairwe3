import { Redis } from '@upstash/redis';

export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'local';
}

const mem = new Map<string, { count: number; resetAt: number }>();

export async function rateLimited(key: string, max: number, windowSec: number): Promise<boolean> {
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const redis = Redis.fromEnv();
      const k = `fair:api:rate:${key}`;
      const count = await redis.incr(k);
      if (count === 1) await redis.expire(k, windowSec);
      return count > max;
    } catch {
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

export function crossOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    return origin !== new URL(req.url).origin;
  } catch {
    return true;
  }
}

export async function bodyLimited(req: Request, maxBytes: number): Promise<string | null> {
  const text = await req.text();
  return text.length > maxBytes ? null : text;
}

export function capMap<V>(map: Map<string, V>, max: number): void {
  while (map.size > max) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}