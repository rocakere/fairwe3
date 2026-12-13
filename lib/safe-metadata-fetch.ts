import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const MAX_BYTES = 128 * 1024;
const ALLOWED_HOSTS = new Set([
  "arweave.net",
  "www.arweave.net",
  "ipfs.io",
  "gateway.pinata.cloud",
  "cf-ipfs.com",
]);

/** arweave.net 现在会 302 到 `https://<txid>.arweave.net/<txid>`，一级子域名同样是官方网关。 */
const ARWEAVE_SUBDOMAIN = /^[a-z0-9_-]{1,64}\.arweave\.net$/i;

function allowedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return ALLOWED_HOSTS.has(host) || ARWEAVE_SUBDOMAIN.test(host) || host.endsWith(".public.blob.vercel-storage.com");
}

function privateIp(ip: string): boolean {
  const v = ip.toLowerCase();
  if (isIP(ip) === 4) {
    const p = ip.split(".").map(Number);
    return p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0] >= 224 ||
      (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && p[1] === 168) || (p[0] === 100 && p[1] >= 64 && p[1] <= 127) ||
      (p[0] === 192 && p[1] === 0) || (p[0] === 198 && (p[1] === 18 || p[1] === 19 || p[1] === 51));
  }
  return v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") ||
    v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb") ||
    v.startsWith("ff") || v.startsWith("::ffff:127.") || v.startsWith("::ffff:10.") ||
    v.startsWith("::ffff:192.168.") || v.startsWith("::ffff:169.254.");
}

async function validateUrl(raw: string): Promise<URL> {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || !allowedHost(url.hostname)) {
    throw new Error("metadata URL is not on the HTTPS allowlist");
  }
  const addresses = await lookup(url.hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => privateIp(address))) {
    throw new Error("metadata host resolves to a private address");
  }
  return url;
}

/** arweave.net 的 302 只在 body 里给跳转目标（有时是 JSON，有时是纯文本），Location 头为空。 */
async function redirectTarget(response: Response): Promise<string | null> {
  const header = response.headers.get("location");
  if (header) return header;
  let text = "";
  try {
    text = await response.text();
  } catch {
    return null;
  }
  if (text) {
    try {
      const j = JSON.parse(text) as { location?: unknown; body?: unknown };
      if (typeof j.location === "string" && j.location) return j.location;
      if (typeof j.body === "string") text = j.body;
    } catch {
      /* 纯文本，直接在下面正则里捞 */
    }
  }
  const m = text.match(/(?:https?:)?\/\/[a-z0-9_-]{1,64}\.arweave\.net\/\S+/i);
  return m ? m[0] : null;
}

/** Fetch only trusted public metadata hosts, validate every redirect and cap the body. */
/**
 * 超时从 3.5s 提到 8s（2026-12-13 实测）：arweave.net 的裸地址不是直接把 JSON 给你，
 * 而是先 302 到 `<规范子域>.arweave.net`，这一跳实测 2.4–5.8 秒，冷交易更慢。
 * 3.5s 会把「慢但能取到」的 uri 判成失败，页面于是没有 logo 与社交链接。
 */
export async function fetchMetadata(uri: string, timeoutMs = 8000): Promise<unknown> {
  let current = new URL(uri);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    for (let redirects = 0; redirects <= 3; redirects++) {
      current = await validateUrl(current.toString());
      const response = await fetch(current, {
        signal: controller.signal,
        redirect: "manual",
        headers: { accept: "application/json", "user-agent": "FairBackers-Metadata/1.0" },
        cache: "no-store",
      });
      if (response.status >= 300 && response.status < 400) {
        const location = await redirectTarget(response);
        if (!location) throw new Error("metadata redirect has no location");
        current = new URL(location, current);
        continue;
      }
      if (!response.ok) throw new Error(`metadata HTTP ${response.status}`);
      const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
      if (!contentType.includes("application/json") && !contentType.includes("text/plain")) {
        throw new Error("metadata is not JSON");
      }
      const length = Number(response.headers.get("content-length") ?? 0);
      if (length > MAX_BYTES) throw new Error("metadata too large");
      const reader = response.body?.getReader();
      if (!reader) throw new Error("metadata response has no body");
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_BYTES) {
          await reader.cancel();
          throw new Error("metadata too large");
        }
        chunks.push(value);
      }
      const buffer = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.byteLength; }
      return JSON.parse(new TextDecoder().decode(buffer));
    }
    throw new Error("too many metadata redirects");
  } finally {
    clearTimeout(timer);
  }
}
