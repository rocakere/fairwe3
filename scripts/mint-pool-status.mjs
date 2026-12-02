/** 一眼看全 mint 池状态：Redis 可用 / 本地加密备份 / 已下发台账 / 在租租约。 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Redis } from '@upstash/redis';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BACKUP = path.join(HERE, 'mint-pool.local.encrypted.json');
const P = 'fair:mint-pool:v1';
const redis = Redis.fromEnv();

let backup = 0;
try { backup = (JSON.parse(fs.readFileSync(BACKUP, 'utf8')).items ?? []).length; } catch {}
const [available, issued, leases] = await Promise.all([
  redis.llen(`${P}:available`),
  redis.scard(`${P}:issued`),
  redis.hlen(`${P}:leases`),
]);
console.log(`Redis 可用池 : ${available}`);
console.log(`本地加密备份 : ${backup}`);
console.log(`已下发台账   : ${issued}（台账启用后领取计数）`);
console.log(`在租未决租约 : ${leases}`);
console.log(`目标水位     : 2500（磨满自动停磨、消耗自动补）`);