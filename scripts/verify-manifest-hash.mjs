#!/usr/bin/env node
// 公开 manifest 三方字节哈希门禁（专家 2026-12-21 第 2 项）：
//   生产 URL 字节哈希 == Arweave L1 字节哈希 == 本地规范 LF 字节哈希
// 同时校验本地文件无任何 CR 字节且字节数等于锁定值，防止 Windows Git 转 CRLF。
// 用法：node scripts/verify-manifest-hash.mjs [--production URL] [--arweave URL] [--local FILE] [--local-only]
// 默认读取 scripts/manifest-lock.json（{production_url, arweave_url, bytes, sha256}）。
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const getArg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const lockFile = path.join(ROOT, 'scripts', 'manifest-lock.json');
const lock = fs.existsSync(lockFile) ? JSON.parse(fs.readFileSync(lockFile, 'utf8')) : {};
const localFile = getArg('--local') || path.join(ROOT, 'public', 'anchor-manifest.json');
const productionUrl = getArg('--production') || lock.production_url || 'https://fairbackers.com/anchor-manifest.json';
const arweaveUrl = getArg('--arweave') || lock.arweave_url;
const localOnly = args.includes('--local-only');

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const local = fs.readFileSync(localFile);
const localSha = sha256(local);
const crCount = local.reduce((n, b) => n + (b === 0x0d ? 1 : 0), 0);
const crlfCount = (local.toString('latin1').match(/\r\n/g) || []).length;
console.log(`local   bytes=${local.length} sha256=${localSha} cr=${crCount} crlf=${crlfCount}`);
let ok = true;
const fail = (msg) => { console.error(`FAIL ${msg}`); ok = false; };

if (crCount !== 0 || crlfCount !== 0) fail('本地 manifest 含 CR/CRLF，必须是纯 LF 规范字节');
if (lock.bytes != null && local.length !== Number(lock.bytes)) fail(`本地 manifest 字节数 ${local.length} ≠ 锁定 ${lock.bytes}`);
if (lock.sha256 && localSha !== lock.sha256) fail(`本地 manifest sha256 ${localSha} ≠ 锁定 ${lock.sha256}`);
if (args.includes('--expect-sha')) {
  const exp = getArg('--expect-sha');
  if (exp && localSha !== exp) fail(`本地 manifest sha256 ${localSha} ≠ expect ${exp}`);
}

async function fetchBytes(url, label, bust = true) {
  const sep = url.includes('?') ? '&' : '?';
  const target = bust ? `${url}${sep}verify_ts=${Date.now()}` : url;
  const res = await fetch(target, {
    headers: { 'cache-control': 'no-cache', pragma: 'no-cache' },
  });
  if (!res.ok) throw new Error(`${label} HTTP ${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const sha = sha256(buf);
  console.log(`${label.padEnd(8)} bytes=${buf.length} sha256=${sha} cr=${buf.reduce((n, b) => n + (b === 0x0d ? 1 : 0), 0)} url=${url}`);
  return { buf, sha };
}

if (!localOnly) {
  if (!arweaveUrl) fail('缺少 Arweave 锚点 URL（--arweave 或 scripts/manifest-lock.json）');
  try {
    const prod = await fetchBytes(productionUrl, 'prod');
    if (prod.sha !== localSha) fail(`生产 URL sha256 ${prod.sha} ≠ 本地 LF ${localSha}`);
    if (prod.buf.length !== local.length) fail(`生产 URL 字节数 ${prod.buf.length} ≠ 本地 ${local.length}`);
    if (prod.buf.includes(0x0d)) fail('生产 URL manifest 含 CR/CRLF');
  } catch (e) { fail(`生产 URL 校验失败：${e.message}`); }
  if (arweaveUrl) {
    try {
      const ar = await fetchBytes(arweaveUrl, 'arweave', false);
      if (ar.sha !== localSha) fail(`Arweave sha256 ${ar.sha} ≠ 本地 LF ${localSha}`);
      if (ar.buf.length !== local.length) fail(`Arweave 字节数 ${ar.buf.length} ≠ 本地 ${local.length}`);
      if (ar.buf.includes(0x0d)) fail('Arweave manifest 含 CR/CRLF');
    } catch (e) { fail(`Arweave 校验失败：${e.message}`); }
  }
}

if (!ok) {
  console.error('MANIFEST HASH GATE FAIL');
  process.exit(1);
}
console.log(localOnly ? 'MANIFEST LOCAL LF PASS' : 'MANIFEST HASH GATE PASS (production == arweave == local LF)');