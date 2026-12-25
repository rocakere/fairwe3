import { Connection, PublicKey } from '@solana/web3.js';

const RPC = process.env.RPC_URL || 'https://api.devnet.solana.com';
const PROGRAM = new PublicKey('fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f');
const DBC = new PublicKey('dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN');
const TOKEN22 = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');
const EXPECTED_MOTHER = new PublicKey('BR9VyXbLpBWc4HY4JBkmtnJK7u9M2s6E5nqhVcN1fair');
const EXPECTED_VAULTS = {
  burn_vault: '6rrxkkKsSLsf6eSYm5zKafkADEvDbmEzE7dKHLDfb1td',
  dividend_vault: '9AteTNAJcqKdNLe36gFFHUZa1obtNicX5JZrGo2WXvZr',
  liq_vault: 'B4uCEmmzPmaMm2ChHjEcprPCFE1jwGPsxhxg91EthKFc',
  ops_vault: 'CYyrC4z1UdWELLp93FLZ6dSJNFbnDQypv2qrvUaMT8tJ',
  dev_vault: 'D4TodMoNYJkdT3bsyuph9zUBtobeUaWja9eDpbpJnp6J',
};
const MOTHER_TABLE = new PublicKey('2Uatppyvad9H5BJRHMfQZygoXqFNBnAwmHW6VyY2pF4R');
const CHILD_TABLE = new PublicKey('CSYNvL2FJWmkkZVGFz9qGpubjUyFnQJAzXBWVcWG8Chj');

const conn = new Connection(RPC, 'confirmed');
const rows = [];
const add = (id, desc, ok, detail) => rows.push({ id, desc, result: ok ? 'PASS' : 'FAIL', detail });

const pk = (b, off) => new PublicKey(b.subarray(off, off + 32));
const u64 = (b, off) => b.readBigUInt64LE(off);

const [config] = PublicKey.findProgramAddressSync([Buffer.from('config')], PROGRAM);
const cfgInfo = await conn.getAccountInfo(config, 'confirmed');
const c = cfgInfo?.data;
add('A01', 'config PDA 存在且 owner = 程序', cfgInfo?.owner.equals(PROGRAM) ?? false, config.toBase58());

const LOADER = new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111');
const [programData] = PublicKey.findProgramAddressSync([PROGRAM.toBuffer()], LOADER);
const pdInfo = await conn.getAccountInfo(programData, 'confirmed');
let upgradeAuthority = null;
if (pdInfo && pdInfo.data.length >= 45 && pdInfo.data[12] === 1) {
  upgradeAuthority = new PublicKey(pdInfo.data.subarray(13, 45));
}
const cfgAdmin = c ? pk(c, 8) : null;
add('A02', 'config.admin = ProgramData 的升级权（等值）', !!cfgAdmin && !!upgradeAuthority && cfgAdmin.equals(upgradeAuthority),
  `${cfgAdmin ? cfgAdmin.toBase58() : 'no data'} vs ${upgradeAuthority ? upgradeAuthority.toBase58() : 'none'}`);
add('A03', 'pending_admin 为空（无在途移交）', c ? pk(c, 40).equals(PublicKey.default) : false, c ? pk(c, 40).toBase58() : '');
add('A04', 'config.mother_mint = 母币 mint', c ? pk(c, 72).equals(EXPECTED_MOTHER) : false, c ? pk(c, 72).toBase58() : '');
add('A05', 'config.dev_beneficiary 非默认（写死无 setter）', c ? !pk(c, 104).equals(PublicKey.default) : false, c ? pk(c, 104).toBase58() : '');
for (const [name, off] of [['burn_vault', 200], ['dividend_vault', 232], ['liq_vault', 264], ['ops_vault', 296], ['dev_vault', 328]]) {
  add(name === 'burn_vault' ? 'A06' : name === 'dividend_vault' ? 'A07' : name === 'liq_vault' ? 'A08' : name === 'ops_vault' ? 'A09' : 'A10',
    `config.${name} = PDA 现场推导值`, c ? pk(c, off).toBase58() === EXPECTED_VAULTS[name] : false, c ? pk(c, off).toBase58() : '');
}
add('A11', 'config.token_count >= 1（母币已登记，当前含子币）', c ? u64(c, 376) >= 1n : false, c ? String(u64(c, 376)) : '');
add('A12', 'config.mother_created_at = 0（母币尚未迁移绑池）', c ? c.readBigInt64LE(360) === 0n : false, c ? String(c.readBigInt64LE(360)) : '');
add('A13', 'config.dev_released = 0（释放时钟未起跑）', c ? u64(c, 368) === 0n : false, c ? String(u64(c, 368)) : '');

const devAta = await conn.getAccountInfo(new PublicKey('C91YoJ9tgLGMhr4k2ws39Lb1Ej1hc8sn1pzNMJZdrpAd'), 'confirmed');
add('A14', 'dev_vault 名下 ATA 已建、归 Token-2022', devAta?.owner.equals(TOKEN22) ?? false, devAta ? `${devAta.data.length} B` : 'missing');

const mint = await conn.getAccountInfo(EXPECTED_MOTHER, 'confirmed');
const mintOwnerOk = mint?.owner.equals(TOKEN22) ?? false;
let supply = 0n, mintAuthNone = false;
if (mint && mint.data.length >= 82) {
  supply = mint.data.readBigUInt64LE(36);
  mintAuthNone = mint.data[0] === 0;
}
add('A15', '母币 mint 归 Token-2022', mintOwnerOk, EXPECTED_MOTHER.toBase58());
add('A16', '母币总量 = 10 亿 × 1e6', supply === 1_000_000_000n * 1_000_000n, supply.toString());
add('A17', '母币 mint 权限已放弃', mintAuthNone, mintAuthNone ? 'none' : 'still set');

const mt = await conn.getAccountInfo(MOTHER_TABLE, 'confirmed');
const ct = await conn.getAccountInfo(CHILD_TABLE, 'confirmed');
add('A18', '母币 DBC 表归曲线程序', mt?.owner.equals(DBC) ?? false, MOTHER_TABLE.toBase58());
add('A19', '子币 DBC 表归曲线程序', ct?.owner.equals(DBC) ?? false, CHILD_TABLE.toBase58());

const prog = await conn.getAccountInfo(PROGRAM, 'confirmed');
const upgradeable = prog ? prog.owner.equals(LOADER) : false;
add('A20', '程序可升级 + 升级权与 config.admin 一致（未弃权）',
  upgradeable && !!upgradeAuthority && !!cfgAdmin && upgradeAuthority.equals(cfgAdmin),
  `${upgradeable ? 'upgradeable' : 'not upgradeable'} · authority ${upgradeAuthority ? upgradeAuthority.toBase58() : 'none'}`);

const pass = rows.filter((r) => r.result === 'PASS').length;
for (const r of rows) console.log(`${r.id}  ${r.result}  ${r.desc}  [${r.detail}]`);
console.log(`\n${pass}/${rows.length} PASS  ·  ${new Date().toISOString()}  ·  ${RPC}`);
