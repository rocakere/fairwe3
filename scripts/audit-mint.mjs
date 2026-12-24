// 审计页「链上事实」一节的复现脚本（只读，不发交易）
// 打印母币 mint 的权限与扩展、程序账户与 ProgramData 的 lamports / 免租额，并逐项 PASS/FAIL
// 用法：node scripts/_audit-mint.mjs [--url <RPC>]
import fs from 'fs';
import { Connection, PublicKey } from '@solana/web3.js';

const PROG = new PublicKey('fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f');
const PROGDATA = new PublicKey('HJSj1sjnHrHvPTLoEZvDdNeB3p7gsoqusEHS1XS5XbpS');
const MINT = new PublicKey('BR9VyXbLpBWc4HY4JBkmtnJK7u9M2s6E5nqhVcN1fair');
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

function rpcFromEnv() {
  try {
    const txt = fs.readFileSync('D:/fair/program/keeper/keeper.env', 'utf8');
    return txt.split(/\r?\n/).find((l) => l.startsWith('RPC=')).slice(4).trim();
  } catch { return 'https://api.devnet.solana.com'; }
}
const argUrl = process.argv.indexOf('--url');
const rpc = argUrl > -1 ? process.argv[argUrl + 1] : (process.env.RPC || rpcFromEnv());
const conn = new Connection(rpc, 'confirmed');

const fails = [];
const ok = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
  if (!cond) fails.push(name);
};

console.log(`RPC: ${rpc.replace(/api-key=[^&]+/, 'api-key=***')}\n`);

// ---- 程序账户 / ProgramData ----
const prog = await conn.getAccountInfo(PROG);
const progRent = await conn.getMinimumBalanceForRentExemption(prog.data.length);
console.log(`[程序账户]   ${PROG.toBase58()}`);
console.log(`  owner=${prog.owner.toBase58()}  dataLen=${prog.data.length}  lamports=${prog.lamports}  rentExempt=${progRent}`);
ok('程序账户余额恰为最低免租额', prog.lamports === progRent, `${prog.lamports} / ${progRent}`);

const pd = await conn.getAccountInfo(PROGDATA);
const pdRent = await conn.getMinimumBalanceForRentExemption(pd.data.length);
console.log(`\n[ProgramData] ${PROGDATA.toBase58()}`);
console.log(`  owner=${pd.owner.toBase58()}  dataLen=${pd.data.length}  lamports=${pd.lamports}  rentExempt=${pdRent}`);
ok('ProgramData 余额恰为最低免租额', pd.lamports === pdRent, `${pd.lamports} / ${pdRent}`);
const codeLen = pd.data.length - 45;
// 第六轮修正：尺寸不再是写死的常量，改为「与构建产物的期望值比较」。
// 期望值可用环境变量覆盖（主网重建后由构建脚本注入），默认取当前 devnet 部署的 707,080 B。
const EXPECTED_CODE_LEN = Number(process.env.EXPECTED_CODE_LEN || 739280);
ok(`扣除 45 B loader 头后等于 ${EXPECTED_CODE_LEN.toLocaleString()} B 代码`, codeLen === EXPECTED_CODE_LEN, `实际 ${codeLen} B`);

// ---- 母币 mint ----
const mi = await conn.getParsedAccountInfo(MINT);
const info = mi.value?.data?.parsed?.info;
console.log(`\n[母币 mint]   ${MINT.toBase58()}`);
console.log(`  ownerProgram=${mi.value?.owner?.toBase58()}  decimals=${info?.decimals}  supply=${info?.supply}`);
ok('mint 归属 Token-2022 程序', mi.value?.owner?.toBase58() === TOKEN_2022);
ok('mintAuthority = null（不可增发）', info?.mintAuthority === null);
ok('freezeAuthority = null（不可冻结）', info?.freezeAuthority === null);
ok('decimals = 6', info?.decimals === 6);
ok('supply = 1,000,000,000', info?.supply === '1000000000000000');

const exts = info?.extensions ?? [];
const ptr = exts.find((e) => e.extension === 'metadataPointer')?.state;
const meta = exts.find((e) => e.extension === 'tokenMetadata')?.state;
console.log(`\n[扩展] ${exts.map((e) => e.extension).join(', ') || '(无)'}`);
if (ptr) {
  console.log(`  metadataPointer: authority=${ptr.authority}  metadataAddress=${ptr.metadataAddress}`);
  ok('metadataPointer.authority = null', ptr.authority === null);
  ok('metadataPointer 指向 mint 自身', ptr.metadataAddress === MINT.toBase58());
}
if (meta) {
  console.log(`  tokenMetadata: ${meta.name} / ${meta.symbol} / updateAuthority=${meta.updateAuthority}`);
  console.log(`  uri=${meta.uri}`);
  ok('tokenMetadata.updateAuthority = null（元数据不可改）', meta.updateAuthority === null);
  ok('tokenMetadata uri 指向 arweave', String(meta.uri).startsWith('https://arweave.net/'));
}

console.log(`\n失败断言 ${fails.length}`);
process.exit(fails.length ? 1 : 0);
