/**
 * 加密 mint 池「真实 BLOB + 真实密钥」干净环境恢复演练（专家第 11 轮 · 主网 GO 前第 2 项，2026-12-16）。
 *
 * 与 _drill-mint-pool-restore.mjs（等价信封演练）的区别：那份用假令牌在临时目录造密文；
 * 这份用真实 BLOB_READ_WRITE_TOKEN 读真实 BLOB 存储（store_oJdmEagn2SXM5ccR），
 * 解密真实密文，并在干净子进程里核对每一把私钥可用。
 *
 * 边界（必须如实写进放行单）：
 *   - BLOB 侧：真实存储 + 真实令牌，已覆盖。
 *   - Redis 侧：本机没有 Upstash 凭据，不能碰生产实例；这里起一个本地
 *     Upstash-REST 兼容桩（/ 与 /pipeline 两个入口，只用 lrange/llen/rpush/sadd/smembers），
 *     让官网真实的 scripts/restore-mint-pool-from-backup.mjs 原样跑在「空池」上，
 *     验证备份 → 干净池、幂等、issued 台账拦已发号的完整恢复路径。
 *     生产 Upstash 的实库恢复仍需所有者提供 UPSTASH_REDIS_REST_URL/TOKEN。
 *
 * 用法（只从环境读令牌，不落任何 .env）：
 *   BLOB_READ_WRITE_TOKEN=... node scripts/_drill-mint-pool-real.mjs
 * 退出码：0 全过 / 1 有失败断言 / 2 缺令牌
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import crypto from 'crypto';
import { spawn, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, '..');
const SELF = fileURLToPath(import.meta.url);
const BACKUP = path.join(HERE, 'mint-pool.local.encrypted.json');
const AVAILABLE = 'fair:mint-pool:v1:available';
const ISSUED = 'fair:mint-pool:v1:issued';
const LEGACY_BLOB = 'mint-pool.json';

const keyOf = (t) => crypto.createHash('sha256').update(t).digest();

function decryptLegacy(packed, token) {
  const d = crypto.createDecipheriv('aes-256-gcm', keyOf(token), Buffer.from(packed.iv, 'base64'));
  d.setAuthTag(Buffer.from(packed.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(packed.ct, 'base64')), d.final()]).toString('utf8');
}

function decryptEnvelope(item, token) {
  const { ciphertext, iv } = typeof item === 'string' ? JSON.parse(item) : item;
  const raw = Buffer.from(ciphertext, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', keyOf(token), Buffer.from(iv, 'base64'));
  d.setAuthTag(raw.subarray(raw.length - 16));
  return Buffer.from(Buffer.concat([d.update(raw.subarray(0, -16)), d.final()]));
}

// ── 子进程：干净环境，只给令牌 ─────────────────────────────────────────────
if (process.argv.includes('--child-legacy') || process.argv.includes('--child-envelope')) {
  const legacy = process.argv.includes('--child-legacy');
  const file = process.argv[process.argv.indexOf(legacy ? '--child-legacy' : '--child-envelope') + 1];
  const token = process.env.DRILL_TOKEN;
  try {
    const { Keypair } = await import('@solana/web3.js');
    let secrets = [];
    if (legacy) {
      const packed = JSON.parse(fs.readFileSync(file, 'utf8'));
      const obj = JSON.parse(decryptLegacy(packed, token));
      const arr = Array.isArray(obj) ? obj : (obj.keys ?? []);
      secrets = arr.map((it) => (Array.isArray(it) ? it : (it.secret ?? it.secretKey)));
    } else {
      const items = JSON.parse(fs.readFileSync(file, 'utf8')).items ?? [];
      secrets = items.map((it) => Uint8Array.from(decryptEnvelope(it, token)));
    }
    let valid = 0;
    const pks = new Set();
    for (const s of secrets) {
      const u = Uint8Array.from(s);
      if (u.length !== 64) continue;
      const kp = Keypair.fromSecretKey(u);
      const re = Keypair.fromSeed(u.slice(0, 32)).publicKey;
      if (re.equals(kp.publicKey)) valid++;
      pks.add(kp.publicKey.toBase58());
    }
    const digest = crypto.createHash('sha256').update([...pks].sort().join(',')).digest('hex').slice(0, 16);
    console.log(JSON.stringify({ ok: true, total: secrets.length, valid, unique: pks.size, digest }));
    process.exit(0);
  } catch (e) {
    console.log(JSON.stringify({ ok: false, err: e.message }));
    process.exit(1);
  }
}

// ── 父进程 ─────────────────────────────────────────────────────────────────
const TOKEN = process.env.BLOB_READ_WRITE_TOKEN;
if (!TOKEN) { console.error('BLOB_READ_WRITE_TOKEN missing'); process.exit(2); }

let FAILS = 0;
const ok = (name, pass, extra = '') => {
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
  if (!pass) FAILS++;
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fair-mint-real-drill-'));

function child(args, token) {
  const r = spawnSync(process.execPath, [SELF, ...args], {
    env: { PATH: process.env.PATH, DRILL_TOKEN: token },
    encoding: 'utf8',
    timeout: 300000,
  });
  let parsed = null;
  try { parsed = JSON.parse((r.stdout || '').trim().split('\n').pop()); } catch { /* 非 JSON 即失败路径 */ }
  return { code: r.status, parsed, stdout: r.stdout, stderr: r.stderr };
}

console.log('== 1 真实 BLOB：列出并取回 mint-pool.json（mint 池的旧主备份）');
const { list, get } = await import('@vercel/blob');
let cursor;
let blobMeta = null;
do {
  const page = await list({ token: TOKEN, limit: 1000, cursor });
  blobMeta = page.blobs.find((b) => b.pathname === LEGACY_BLOB) ?? blobMeta;
  cursor = page.hasMore ? page.cursor : undefined;
} while (cursor);
ok('BLOB 存储里存在 mint-pool.json', !!blobMeta, blobMeta ? `size=${blobMeta.size} uploadedAt=${blobMeta.uploadedAt}` : 'not found');

const legacyFile = path.join(tmp, 'mint-pool.json');
let legacyBytes = 0;
if (blobMeta) {
  const legacy = await get(LEGACY_BLOB, { access: 'public', useCache: false });
  const buf = Buffer.from(await new Response(legacy.stream).arrayBuffer());
  fs.writeFileSync(legacyFile, buf, { mode: 0o600 });
  legacyBytes = buf.length;
  ok('下载字节数与 list 元数据一致', legacyBytes === blobMeta.size, `${legacyBytes}/${blobMeta.size}`);
} else {
  ok('下载字节数与 list 元数据一致', false, 'no blob');
}

console.log('\n== 2 干净子进程用真实令牌解 legacy 密文（{ct, tag, iv} → {keys:[{secret}]}）');
const leg = child(['--child-legacy', legacyFile], TOKEN);
ok('真实令牌解开 legacy 密文', leg.code === 0 && leg.parsed?.ok === true, JSON.stringify(leg.parsed));
ok('legacy 里每把私钥都是 64 字节且可重建同一公钥', !!leg.parsed?.ok && leg.parsed.total > 0 && leg.parsed.valid === leg.parsed.total && leg.parsed.unique === leg.parsed.total,
  leg.parsed ? `total=${leg.parsed.total} valid=${leg.parsed.valid} unique=${leg.parsed.unique}` : '');
const legWrong = child(['--child-legacy', legacyFile], TOKEN + 'x');
ok('错令牌解不开 legacy 密文（fail-closed）', legWrong.code !== 0 && legWrong.parsed?.ok === false, legWrong.parsed?.err ?? '');
const packedRaw = JSON.parse(fs.readFileSync(legacyFile, 'utf8'));
const ctBuf = Buffer.from(packedRaw.ct, 'base64'); ctBuf[0] ^= 0xff;
fs.writeFileSync(path.join(tmp, 'legacy-tampered.json'), JSON.stringify({ ...packedRaw, ct: ctBuf.toString('base64') }), { mode: 0o600 });
const legTamper = child(['--child-legacy', path.join(tmp, 'legacy-tampered.json')], TOKEN);
ok('legacy 密文被改一个字节解不开', legTamper.code !== 0 && legTamper.parsed?.ok === false, legTamper.parsed?.err ?? '');

console.log('\n== 3 真实本地加密备份（scripts/mint-pool.local.encrypted.json，200 多 KB 的逐条信封）');
const backupCopy = path.join(tmp, 'mint-pool.local.encrypted.json');
fs.copyFileSync(BACKUP, backupCopy);
fs.chmodSync(backupCopy, 0o600);
const backupCount = (JSON.parse(fs.readFileSync(backupCopy, 'utf8')).items ?? []).length;
const env = child(['--child-envelope', backupCopy], TOKEN);
ok('真实令牌解开全部本地备份条目', env.code === 0 && env.parsed?.ok === true && env.parsed.total === backupCount && env.parsed.valid === backupCount,
  env.parsed ? `total=${env.parsed.total} valid=${env.parsed.valid} unique=${env.parsed.unique}` : '');
ok('备份内无重复公钥', env.parsed?.unique === backupCount, `unique=${env.parsed?.unique} total=${backupCount}`);
const envWrong = child(['--child-envelope', backupCopy], TOKEN + 'x');
ok('错令牌解不开本地备份（fail-closed）', envWrong.code !== 0 && envWrong.parsed?.ok === false, envWrong.parsed?.err ?? '');
const envTamperItems = JSON.parse(fs.readFileSync(backupCopy, 'utf8')).items.slice(0, 5).map((it) => {
  const o = JSON.parse(it); const raw = Buffer.from(o.ciphertext, 'base64'); raw[0] ^= 0xff;
  return JSON.stringify({ ...o, ciphertext: raw.toString('base64') });
});
fs.writeFileSync(path.join(tmp, 'backup-tampered.json'), JSON.stringify({ version: 1, items: envTamperItems }), { mode: 0o600 });
const envTamper = child(['--child-envelope', path.join(tmp, 'backup-tampered.json')], TOKEN);
ok('本地备份密文被改一个字节解不开', envTamper.code !== 0 && envTamper.parsed?.ok === false, envTamper.parsed?.err ?? '');

console.log('\n== 4 干净 Redis（本地 Upstash-REST 兼容桩）上跑官网真实恢复脚本 restore-mint-pool-from-backup.mjs');
const lists = new Map();
const sets = new Map();
const maybeParse = (s) => { try { return JSON.parse(s); } catch { return s; } };
function runCmd(cmd) {
  const [opRaw, key, ...args] = cmd.map(String);
  const op = opRaw.toLowerCase();
  if (op === 'lrange') {
    const l = lists.get(key) ?? [];
    let s = Number(args[0]); let e = Number(args[1]);
    if (s < 0) s = Math.max(0, l.length + s);
    if (e < 0) e = l.length + e;
    return l.slice(s, e + 1).map(maybeParse);
  }
  if (op === 'llen') return (lists.get(key) ?? []).length;
  if (op === 'rpush') { const l = lists.get(key) ?? []; l.push(...args); lists.set(key, l); return l.length; }
  if (op === 'smembers') return [...(sets.get(key) ?? [])];
  if (op === 'sadd') { const s = sets.get(key) ?? new Set(); let n = 0; for (const a of args) { if (!s.has(a)) { s.add(a); n++; } } sets.set(key, s); return n; }
  if (op === 'ping') return 'PONG';
  throw new Error('stub unsupported: ' + opRaw);
}
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    try {
      const json = JSON.parse(body || '[]');
      const isPipe = req.url.includes('pipeline') || (Array.isArray(json[0]));
      const out = isPipe ? json.map((c) => ({ result: runCmd(c) })) : { result: runCmd(json) };
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(out));
    } catch (e) {
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

// 注意：必须用异步 spawn。用 spawnSync 会卡住父进程的事件循环，本地 Upstash 桩就没法应答 → 死锁。
function restore(args = []) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, ['scripts/restore-mint-pool-from-backup.mjs', ...args], {
      cwd: WEB,
      env: {
        PATH: process.env.PATH,
        BLOB_READ_WRITE_TOKEN: TOKEN,
        UPSTASH_REDIS_REST_URL: `http://127.0.0.1:${port}`,
        UPSTASH_REDIS_REST_TOKEN: 'drill-stub-token',
      },
    });
    let stdout = '';
    let stderr = '';
    p.stdout.on('data', (d) => { stdout += d; });
    p.stderr.on('data', (d) => { stderr += d; });
    p.on('close', (code) => {
      const m = /backup=(\d+) present=(\d+) issued=(\d+) restore=(\d+)/.exec(stdout || '');
      resolve({ code, m: m ? m.slice(1).map(Number) : null, stdout, stderr });
    });
  });
}

const dry1 = await restore(['--dry-run']);
ok('空池 dry-run：备份数=本地条目数、present=0、issued=0、restore=全部',
  dry1.code === 0 && !!dry1.m && dry1.m[0] === backupCount && dry1.m[1] === 0 && dry1.m[2] === 0 && dry1.m[3] === backupCount,
  dry1.m ? `backup=${dry1.m[0]} present=${dry1.m[1]} issued=${dry1.m[2]} restore=${dry1.m[3]}` : dry1.stderr.slice(0, 200));

const run1 = await restore([]);
const poolAfter = (lists.get(AVAILABLE) ?? []).length;
ok('空池真执行：恢复全部条目，池大小=备份数',
  run1.code === 0 && /Restored \d+ keys/.test(run1.stdout) && poolAfter === backupCount,
  `pool=${poolAfter}/${backupCount} ${run1.stdout.trim().replace(/\n/g, ' | ').slice(0, 200)}`);

const dry2 = await restore(['--dry-run']);
ok('再次 dry-run：present=全部、restore=0（幂等，不重复入池）',
  dry2.code === 0 && !!dry2.m && dry2.m[1] === backupCount && dry2.m[2] === 0 && dry2.m[3] === 0,
  dry2.m ? `backup=${dry2.m[0]} present=${dry2.m[1]} issued=${dry2.m[2]} restore=${dry2.m[3]}` : dry2.stderr.slice(0, 200));

// 模拟「某把号已经下发过」：从池里拿走一条，并把它的公钥记进 issued 台账
const { Keypair } = await import('@solana/web3.js');
const listRaw = lists.get(AVAILABLE);
const stolenRaw = listRaw.shift();
const stolenSecret = decryptEnvelope(stolenRaw, TOKEN);
const stolenPk = Keypair.fromSecretKey(Uint8Array.from(stolenSecret)).publicKey.toBase58();
const issuedSet = sets.get(ISSUED) ?? new Set();
issuedSet.add(stolenPk);
sets.set(ISSUED, issuedSet);
const dry3 = await restore(['--dry-run']);
ok('issued 台账拦住已下发号：issued=1、present=N-1、restore=0',
  dry3.code === 0 && !!dry3.m && dry3.m[1] === backupCount - 1 && dry3.m[2] === 1 && dry3.m[3] === 0,
  dry3.m ? `backup=${dry3.m[0]} present=${dry3.m[1]} issued=${dry3.m[2]} restore=${dry3.m[3]}` : dry3.stderr.slice(0, 200));

const run2 = await restore([]);
const poolFinal = (lists.get(AVAILABLE) ?? []).length;
ok('真执行也不把已下发号放回池（池大小仍为 N-1）', run2.code === 0 && poolFinal === backupCount - 1, `pool=${poolFinal}/${backupCount - 1}`);

server.close();
fs.rmSync(tmp, { recursive: true, force: true });

console.log(`\nFAILS ${FAILS}`);
console.log(`MINT-POOL 真实恢复演练失败断言 ${FAILS}`);
process.exit(FAILS === 0 ? 0 : 1);