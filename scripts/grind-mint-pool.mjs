/** Maintain the encrypted fair-suffix mint inventory in Upstash Redis. */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { ProxyAgent, setGlobalDispatcher } from 'undici';
import { Redis } from '@upstash/redis';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const TARGET = Number(flag('--target', 12));
const INTERVAL = Number(flag('--interval', 60000));
const WATCH = args.includes('--watch');
const BIN = flag('--bin', process.env.GRINDER_BIN || path.join(HERE, 'mint-grinder', 'target', 'release', 'mint-grinder'));
const AVAILABLE = 'fair:mint-pool:v1:available';
const LOCK = 'fair:mint-pool:v1:refill-lock';
if (process.env.PROXY) setGlobalDispatcher(new ProxyAgent(process.env.PROXY));
if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('BLOB_READ_WRITE_TOKEN missing (used only for inventory encryption)');
const redis = Redis.fromEnv();
const KEY = crypto.createHash('sha256').update(process.env.BLOB_READ_WRITE_TOKEN).digest();
const BACKUP = path.join(HERE, 'mint-pool.local.encrypted.json');
const TOKEN_FILE = path.join(HERE, '.grinder-lock-token');

function encrypt(secret) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const encrypted = Buffer.concat([cipher.update(Uint8Array.from(secret)), cipher.final()]);
  return JSON.stringify({
    ciphertext: Buffer.concat([encrypted, cipher.getAuthTag()]).toString('base64'),
    iv: iv.toString('base64'),
  });
}

function grind(count) {
  return new Promise((resolve, reject) => {
    const extra = process.env.GRINDER_THREADS ? ['--threads', process.env.GRINDER_THREADS] : [];
    const child = spawn(BIN, ['--count', String(count), ...extra], { stdio: ['ignore', 'pipe', 'inherit'] });
    let buf = '';
    const out = [];
    child.stdout.on('data', (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line) out.push(JSON.parse(line));
      }
    });
    child.on('error', reject);
    child.on('close', (code) => code === 0 ? resolve(out) : reject(new Error(`grinder exit ${code}`)));
  });
}

function saveEncryptedBackup(items) {
  let existing = [];
  try { existing = JSON.parse(fs.readFileSync(BACKUP, 'utf8')).items ?? []; } catch {}
  const temp = `${BACKUP}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify({ version: 1, items: [...existing, ...items] }, null, 2), { mode: 0o600 });
  fs.renameSync(temp, BACKUP);
}

// 内存锁：本进程上一轮补池还在跑时，定时 tick 直接返回，绝不叠出并行循环。
let running = false;

async function topUp() {
  if (running) return;
  const lockToken = crypto.randomUUID();
  if (!(await redis.set(LOCK, lockToken, { nx: true, ex: 3600 }))) {
    console.log('补池锁被占用（其它实例或重启残留），本轮跳过');
    return;
  }
  running = true;
  fs.writeFileSync(TOKEN_FILE, JSON.stringify({ pid: process.pid, token: lockToken }), { mode: 0o600 });
  try {
    let size = Number(await redis.llen(AVAILABLE));
    console.log(new Date().toISOString(), 'pool', size, 'target', TARGET);
    const batchSize = Number(flag('--batch', 25));
    while (size < TARGET) {
      const fresh = await grind(Math.min(batchSize, TARGET - size));
      if (!fresh.length) throw new Error('grinder returned no keys');
      const encrypted = fresh.map((k) => encrypt(k.secret));
      await redis.rpush(AVAILABLE, ...encrypted);
      saveEncryptedBackup(encrypted);
      // 整轮要连磨几十小时：每批给锁续期，避免 1 小时到期后定时 tick 误开第二条循环。
      await redis.expire(LOCK, 3600);
      // 读真实池量而非本地累加：日志不会"倒退"，到 target 即停，不超调。
      size = Number(await redis.llen(AVAILABLE));
      console.log(new Date().toISOString(), 'added', fresh.length, 'pool', size, '/', TARGET);
    }
  } finally {
    running = false;
    await redis.eval(`if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end`, [LOCK], [lockToken]);
  }
}

// 启动自愈：只清"本机上一进程死掉后留下的锁"（pid 已不存在且锁值等于旧令牌），活实例持有的锁绝不碰。
try {
  const st = JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8'));
  let alive = true;
  try { process.kill(st.pid, 0); } catch { alive = false; }
  if (!alive && (await redis.get(LOCK)) === st.token) await redis.del(LOCK);
} catch {}

await topUp();
if (WATCH) setInterval(() => topUp().catch((e) => console.error('topUp error', e.message)), INTERVAL);
