import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { put } from '@vercel/blob';
import { Redis } from '@upstash/redis';
import { publicIssuanceBlocked } from '@/lib/issuance-gate';


const EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const MAX_FILE_BYTES = 100 * 1024;
const MAX_BODY_BYTES = 300 * 1024;
const MAX_EDGE_PX = 1024;

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 8;
const hits = new Map<string, { count: number; resetAt: number }>();

function rateLimited(ip: string): { ok: boolean; retryAfter?: number } {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
  }
  const rec = hits.get(ip);
  if (!rec || rec.resetAt <= now) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true };
  }
  if (rec.count >= MAX_PER_WINDOW) {
    return { ok: false, retryAfter: Math.ceil((rec.resetAt - now) / 1000) };
  }
  rec.count += 1;
  return { ok: true };
}

function sniff(buf: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  return null;
}

function pixelSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length > 24 && buf[0] === 0x89 && buf.toString('latin1', 1, 4) === 'PNG') {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i += 1; continue; }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xc3) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}

const clip = (v: FormDataEntryValue | null, max: number) => String(v ?? '').trim().slice(0, max);

class LinkError extends Error {}

// The launch form is free text, so bare domains, bare handles and scheme-only
// stubs ("https://") are normal input. `new URL()` throws a bare "Invalid URL"
// on all of them, so normalise to an absolute URL before parsing.
const normalizeLink = (raw: string) => {
  const value = raw.trim().replace(/^@+/, '').replace(/^\/+/, '');
  if (!value) return '';
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value) ? value : `https://${value}`;
};

const LINK_LABEL: Record<string, string> = {
  website: '网页链接',
  x: 'X 链接',
  telegram: 'Telegram 链接',
};

const safeLink = (v: FormDataEntryValue | null, field: keyof typeof LINK_LABEL) => {
  const value = clip(v, 200);
  if (!value) return '';
  const label = LINK_LABEL[field];
  let url: URL;
  try {
    url = new URL(normalizeLink(value));
  } catch {
    throw new LinkError(`${label}格式不对：“${value}”不是完整网址，请写全 https:// 开头（例如 https://example.com），或者留空`);
  }
  if (url.protocol !== 'https:') {
    throw new LinkError(`${label}必须以 https:// 开头（当前填的是“${value}”），或者留空`);
  }
  if (!url.hostname.includes('.')) {
    throw new LinkError(`${label}缺少域名（当前填的是“${value}”）。只填句柄会写成死链，请写完整网址，例如 https://x.com/yourname，或者留空`);
  }
  return url.toString();
};

const MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
};

async function store(bytes: Buffer, key: string, contentType: string, origin: string): Promise<string> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(key, bytes, {
      access: 'public',
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return blob.url;
  }
  if (process.env.VERCEL) {
    throw new Error('BLOB_READ_WRITE_TOKEN missing');
  }
  const localPath = path.join(process.cwd(), 'public', key);
  await fs.mkdir(path.dirname(localPath), { recursive: true });
  await fs.writeFile(localPath, bytes);
  return `${origin}/${key}`;
}

export async function POST(req: Request) {
  const gate = publicIssuanceBlocked();
  if (gate) return gate;
  const ip =
    (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    req.headers.get('x-real-ip') ||
    'unknown';

  const limit = rateLimited(ip);
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'too many uploads, try again later' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfter ?? 60) } },
    );
  }

  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    const redis = Redis.fromEnv();
    const key = `fair:upload:rate:${ip}`;
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, 3600);
    if (count > 20) return NextResponse.json({ error: 'too many uploads, try again later' }, { status: 429 });
  }

  const declared = Number(req.headers.get('content-length') || 0);
  if (declared && declared > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'request too large (max 3MB)' }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'bad form body' }, { status: 400 });
  }
  const file = form.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'no file' }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: 'image must be under 100KB' }, { status: 413 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const realExt = sniff(buf);
  const claimed = EXT[file.type] || (file.name.split('.').pop() || '').toLowerCase().replace('jpeg', 'jpg');
  if (!realExt || !['png', 'jpg', 'webp'].includes(claimed)) {
    return NextResponse.json({ error: 'unsupported image type' }, { status: 415 });
  }
  const ext = realExt;
  const px = pixelSize(buf);
  if (px && Math.max(px.width, px.height) > MAX_EDGE_PX) {
    return NextResponse.json({ error: `image must be at most ${MAX_EDGE_PX}px on the long edge` }, { status: 413 });
  }

  const origin = req.headers.get('origin') || new URL(req.url).origin;
  const id = crypto.randomBytes(8).toString('hex');

  let image: string;
  let uri: string;
  try {
    image = await store(buf, `uploads/${id}.${ext}`, MIME[ext], origin);

    const meta = {
      name: clip(form.get('name'), 64),
      symbol: clip(form.get('symbol'), 16),
      description: clip(form.get('description'), 600),
      image,
      website: safeLink(form.get('website'), 'website'),
      twitter: safeLink(form.get('x'), 'x'),
      telegram: safeLink(form.get('telegram'), 'telegram'),
    };
    uri = await store(
      Buffer.from(JSON.stringify(meta, null, 2), 'utf8'),
      `meta/${id}.json`,
      'application/json',
      origin,
    );
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === 'BLOB_READ_WRITE_TOKEN missing') {
      return NextResponse.json(
        { error: '图片存储未配置（缺 BLOB_READ_WRITE_TOKEN），暂时无法发射' },
        { status: 503 },
      );
    }
    if (e instanceof LinkError) {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    console.error('upload failed', e);
    return NextResponse.json({ error: `upload failed: ${msg}` }, { status: 500 });
  }

  return NextResponse.json({ image, uri });
}
