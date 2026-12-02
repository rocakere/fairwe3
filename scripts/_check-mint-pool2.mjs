// 临时核查：远程 Blob 池数量/后缀/唯一性/私钥完整性
import fs from 'node:fs';
import crypto from 'node:crypto';
import nacl from 'tweetnacl';
import { get } from '@vercel/blob';

const envTxt = fs.readFileSync('D:/flpwe3/flp-treasury/keeper/mint-grinder.env', 'utf8');
const TOKEN = (envTxt.match(/^BLOB_READ_WRITE_TOKEN=(.+)$/m) || [])[1].trim();
const key = crypto.createHash('sha256').update(TOKEN).digest();

const r = await get('mint-pool.json', { access: 'private', token: TOKEN, useCache: false });
const buf = Buffer.from(await new Response(r.stream).arrayBuffer());
const obj = JSON.parse(buf.toString('utf8'));
const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(obj.iv, 'base64'));
d.setAuthTag(Buffer.from(obj.tag, 'base64'));
const plain = Buffer.concat([d.update(Buffer.from(obj.ct, 'base64')), d.final()]).toString('utf8');
const pool = JSON.parse(plain);

const pubs = pool.map((x) => x.publicKey ?? x.pub ?? x.pubkey);
const sks = pool.map((x) => x.secretKey ?? x.secret ?? x.sk);
const fair = pubs.filter((p) => p.toLowerCase().endsWith('fair')).length;
const uniq = new Set(pubs).size;

const sample = [];
for (let i = 0; i < pool.length; i += Math.max(1, Math.floor(pool.length / 12))) sample.push(i);
let ok = 0;
for (const i of sample) {
  const s = Buffer.from(sks[i], 'base64');
  const kp = nacl.sign.keyPair.fromSecretKey(s);
  if (Buffer.from(kp.publicKey).toString('base64') === Buffer.from(pubs[i], 'base64')) ok++;
}
console.log(JSON.stringify({
  cipherBytes: buf.length,
  count: pool.length,
  fairSuffix: fair,
  unique: uniq,
  sampleChecked: sample.length,
  sampleOk: ok,
  first: pubs[0],
  last: pubs[pubs.length - 1],
  fields: Object.keys(pool[0] ?? {}),
}, null, 2));
