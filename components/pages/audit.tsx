import { REPO_SITE } from '@/lib/repo';
import type { Lang } from '@/lib/i18n';

type Row = [string, string, string];

const ZH_CHECKS: Row[] = [
  ['A01', 'config PDA 存在且 owner = 程序', 'PASS'],
  ['A02', 'config.admin = 部署升级钥（尚未移交多签）', 'PASS'],
  ['A03', 'pending_admin 为空（无在途移交）', 'PASS'],
  ['A04', 'config.mother_mint = 母币 mint', 'PASS'],
  ['A05', 'config.dev_beneficiary 非默认（写死、无 setter）', 'PASS'],
  ['A06', 'config.burn_vault = PDA 现场推导值', 'PASS'],
  ['A07', 'config.dividend_vault = PDA 现场推导值', 'PASS'],
  ['A08', 'config.liq_vault = PDA 现场推导值', 'PASS'],
  ['A09', 'config.ops_vault = PDA 现场推导值', 'PASS'],
  ['A10', 'config.dev_vault = PDA 现场推导值', 'PASS'],
  ['A11', 'config.token_count ≥ 1（母币已登记，当前 4）', 'PASS'],
  ['A12', 'config.mother_created_at = 0（母币尚未迁移绑池）', 'PASS'],
  ['A13', 'config.dev_released = 0（5% 释放时钟未起跑）', 'PASS'],
  ['A14', 'dev_vault 名下 ATA 已建、归 Token-2022', 'PASS'],
  ['A15', '母币 mint 归 Token-2022', 'PASS'],
  ['A16', '母币总量 = 10 亿 × 1e6', 'PASS'],
  ['A17', '母币 mint 权限已放弃', 'PASS'],
  ['A18', '母币 DBC 表归曲线程序', 'PASS'],
  ['A19', '子币 DBC 表归曲线程序', 'PASS'],
  ['A20', '程序可升级部署（v1 升级权未弃权）', 'PASS'],
];

const EN_CHECKS: Row[] = [
  ['A01', 'config PDA exists and is owned by the program', 'PASS'],
  ['A02', 'config.admin = the deploy upgrade key (not yet moved to multisig)', 'PASS'],
  ['A03', 'pending_admin is empty (no transfer in flight)', 'PASS'],
  ['A04', 'config.mother_mint equals the mother mint', 'PASS'],
  ['A05', 'config.dev_beneficiary is non-default (hardcoded, no setter)', 'PASS'],
  ['A06', 'config.burn_vault equals the derived PDA', 'PASS'],
  ['A07', 'config.dividend_vault equals the derived PDA', 'PASS'],
  ['A08', 'config.liq_vault equals the derived PDA', 'PASS'],
  ['A09', 'config.ops_vault equals the derived PDA', 'PASS'],
  ['A10', 'config.dev_vault equals the derived PDA', 'PASS'],
  ['A11', 'config.token_count ≥ 1 (mother registered, currently 4)', 'PASS'],
  ['A12', 'config.mother_created_at = 0 (mother not migrated yet)', 'PASS'],
  ['A13', 'config.dev_released = 0 (5% vesting clock not started)', 'PASS'],
  ['A14', 'the dev_vault ATA exists and is Token-2022 owned', 'PASS'],
  ['A15', 'mother mint is Token-2022 owned', 'PASS'],
  ['A16', 'mother supply = 1,000,000,000 × 1e6', 'PASS'],
  ['A17', 'mother mint authority revoked', 'PASS'],
  ['A18', 'mother DBC table owned by the curve program', 'PASS'],
  ['A19', 'child DBC table owned by the curve program', 'PASS'],
  ['A20', 'program deployed as upgradeable (v1 upgrade authority retained)', 'PASS'],
];

function Table({ head, rows }: { head: Row; rows: Row[] }) {
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-black/10">
      <div className="grid grid-cols-[3.5rem_1fr_3.5rem] gap-2 bg-black/[0.03] px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-black/50">
        <div>{head[0]}</div>
        <div>{head[1]}</div>
        <div className="text-right">{head[2]}</div>
      </div>
      {rows.map((r, i) => (
        <div
          key={r[0]}
          className={`grid grid-cols-[3.5rem_1fr_3.5rem] items-start gap-2 px-4 py-2 text-xs leading-6 text-black/70 ${
            i % 2 ? 'bg-black/[0.015]' : ''
          }`}
        >
          <div className="font-mono text-[11px] text-black/40">{r[0]}</div>
          <div>{r[1]}</div>
          <div className={`text-right text-[11px] font-semibold ${r[2] === 'PASS' ? 'text-emerald-600' : 'text-black/35'}`}>{r[2]}</div>
        </div>
      ))}
    </div>
  );
}

export default function AuditPage({ lang }: { lang: Lang }) {
  return lang === 'en' ? <EnBody /> : <ZhBody />;
}

function ZhBody() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-purple-700">SECURITY · v1</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">安全审查与可验证性</h1>
      <p className="mt-4 text-sm text-gray-500">内部审查 + 链上只读回归，全部证据可复现。第三方审计尚未签约。</p>

      <div className="mt-6 flex flex-wrap items-center gap-2 print:hidden">
        <a
          href="/audit.pdf?v=3b"
          download="FAIR-Security-Review-zh-v1.pdf"
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-purple-600 to-purple-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:shadow-lg"
        >
          ↓ 下载 PDF
        </a>
        <a
          href={REPO_SITE}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-4 py-2.5 text-sm font-semibold text-black/70 hover:bg-black/5"
        >
          官网源码 ↗
        </a>
      </div>

      <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900">
        <span className="font-semibold">状态声明：</span>
        本页是<strong>团队内部审查 + Devnet 链上回归</strong>的结果，<strong>不是第三方审计报告</strong>。第三方审计（OtterSec / Neodyme / Halborn 级）尚未签约，签约与报告发布后会在此页更新。请不要把本页当作背书。
      </div>

      <div className="mt-4 rounded-xl border border-purple-200 bg-purple-50 p-4 text-xs leading-6 text-purple-950">
        <span className="font-semibold">当前主网状态（2026-12-26 更新）：</span>
        母币 Fairbackers（FAIR）已于 2026-12-25 在主网正式发行，发行交易 <span className="font-mono break-all">LBMLh4GPWNwpTeGGjh8Zs6QgwzuoguUEozH5YqofvcCLCMMcveDEHHmzjwhRtuQ3eFBnPkVQNfs45TYBN13GjQq</span>（slot <span className="font-mono">485,827,675</span>）：mint <span className="font-mono break-all">65Gfc7sUzok8d9CLaYBB7s1zEULbWrVQqRUzzxRRfair</span> 由 Token-2022 持有、总量 10 亿枚、decimals 6，<span className="font-semibold">mint 与 freeze 权限均已置空</span>；曲线池 <span className="font-mono break-all">HvpLHmeGTAx5LCG1C1HSMozz5PYzaQ7WfoTQ5jSwY8dw</span> 归 DBC 程序（母币 DBC 表 <span className="font-mono break-all">Ek74sG6k3dG6byFGB8H16az2MP5yqr8F6hmXQAtNLqwv</span>）。截至本日曲线累计约 <span className="font-semibold">28.72 SOL</span>（400 SOL 门槛的 7.2%），尚未毕业迁移：<span className="font-mono">config.mother_created_at = 0</span>、<span className="font-mono">config.dev_released = 0</span>（5% 释放时钟未起跑）、<span className="font-mono">config.token_count = 3</span>（母币 + 2 枚子币）；<span className="font-mono">config.paused = false</span>（链上直读），当日池上有正常成交。FAIR 程序部署在 Solana 主网，Program ID <span className="font-mono">fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f</span>。主网升级权（同时是 config.admin）为冷钱包 1 <span className="font-mono break-all">9G94KPpvS297Fk9DgH8oi1aif2hbBkdEqutWiV6HnoCb</span>；白名单登记与启停（allow_* / set_*_active）是 admin 权限；config.dividend_authority 与 config.ops_owner 是 Squads v4 运营/分红多签；config.ops 为 keeper 热钥，仅可执行 bind_pool / burn_buyback / add_liquidity_vault；DBC 与 CP-AMM 仍由外部升级权 <span className="font-mono break-all">JADaUV8kvDpDbJr55wxXJHVaBS3VCj8thZZHjfeuCVLd</span> 管理升级。程序字节仍是 <span className="font-mono">55f4ac5f…c284</span>（739,280 B）。主网首次部署 slot <span className="font-mono">482,633,638</span>（initial_deploy_tx <span className="font-mono break-all">66LeXwUKv4wbBY16z73BBrUAtzWcBZ6VcuZEeAgSZW7K4A6C7ub9fA9CNEKjGQTFdVvMPt47gDGb9eqgWztYNoHM</span>；<span className="font-semibold">upgrade_tx 为 null，没有升级交易</span>）。真实主网验证记录：verify PDA <span className="font-mono break-all">Fs9heSEr49F2LBB3AenptQc2aZguucsxzrteVmAzhyLi</span>，验证交易 <span className="font-mono break-all">QZbJJkCKxK3esfVmkuSfctMNimkBvhSJ7tDUcLjqewUTwxn4q8s4afvwLwVJDnNNyc1fcMuX5pE6BzqR6jkPke2</span>（slot <span className="font-mono">482,677,425</span>）。交易 <span className="font-mono break-all">fKHaT7Hu3Fj43f1VW93LKP7oBmCP986GDgdFyyjyX6QTDFWe3ogkV38oce5vmyNiTYTGebnQ1B111BTHSebJanF</span>（slot <span className="font-mono">482,686,853</span>）是 Security.txt 写入交易，不是程序升级，也不是验证交易。第一、三、四、七节保留的是 Devnet 历史验证证据，<span className="font-semibold">不能当作主网当前状态</span>；主网实时清单以 <a className="font-mono underline" href="https://fairbackers.com/anchor-manifest.json">https://fairbackers.com/anchor-manifest.json</a> 为准。
      </div>

      <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-xs leading-6 text-red-900">
        <span className="font-semibold">废弃池/旧 mint 声明（2026-12-18）：</span>
        主网曾误建的旧池 <span className="font-mono break-all">4a6PFxN7e1xd9rSraKdPy7UxYHuXgLU7addcxCwLfcSK</span> 与旧 mint <span className="font-mono break-all">6rJ2yXLVbuyhNQrJBdCYgQEXw7tcyojqiqYYfKMnPGAs</span> 不归属 FAIR 正式发行，已从官网与 keeper 隔离并永久废弃；请勿买入、提供流动性或交互。旧池无法在链上关闭，任何仍显示该池的入口均非官方。
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">一、审查范围与版本</h2>
      <div className="mt-4 space-y-2 rounded-xl border border-black/10 p-4 text-xs leading-6 text-black/70">
        <div><span className="font-semibold text-black">程序</span>　fair-core（Anchor，25 条指令；无 set_params / close / migrate / set_upgrade_authority）</div>
        <div><span className="font-semibold text-black">Devnet Program</span>　<span className="font-mono">fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f</span>（六号世界，2026-12-14 同 ID 升级至 v1 候选 B）</div>
        <div><span className="font-semibold text-black">ProgramData</span>　<span className="font-mono">HJSj1sjnHrHvPTLoEZvDdNeB3p7gsoqusEHS1XS5XbpS</span></div>
        <div><span className="font-semibold text-black">升级权</span>　<span className="font-mono">JAw2puwRMQ3z29sv7LnHn5x12SprJfVhCg6qQUeq4DHk</span>（团队部署钥；灰度期保留单签，运行稳定后移交 2/3 多签，<span className="font-semibold">当前未弃权</span>）</div>
        <div><span className="font-semibold text-black">〔历史〕五号 Program</span>　<span className="font-mono line-through">481b8pBnm5wf3Zsku11LFW7SeSw5dnigE5oFYjMv69PY</span>（2026-12-09 被六号取代，勿再交互）</div>
        <div><span className="font-semibold text-black">〔历史〕四号 Program</span>　<span className="font-mono line-through">9CV11MupjwxtFfgm5tF47XR85eBRoceBSJvTFSeXEy5j</span>（已 close，勿再交互）</div>
        <div><span className="font-semibold text-black">生产字节码</span>　739,280 B · sha256 <span className="font-mono break-all">55f4ac5f997d4b49f9543af62a030f2de4f8213241858d907b0aadef43e9c284</span>（官方镜像 <span className="font-mono text-xs">solana-verifiable-build:4.4.1</span> + <span className="font-mono text-xs">--arch v3</span> 产物，2026-12-14 同 ID 升级上线，slot 532,738,860）</div>
        <div><span className="font-semibold text-black">审查方式</span>　源码逐条权限核对 + 常量表核对 + Devnet 只读回归（24 条）</div>
        <div><span className="font-semibold text-black">结论</span>　链上状态与源码设计一致；可变面仅限“6 条 admin-only setter + admin 两步移交”；升级权未弃权，属明确披露的风险项</div>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">二、权限边界（25 条指令）</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        <span className="font-semibold">不可变的是经济规则：</span>母币 40/30/20/10、子币 85/10/5、母币曲线 65/30/5、子币曲线 70/30/0、1.5% 曲线费 / 0.5% 迁移后费、400 SOL 迁移门、5% 预留 180 天 cliff + 10×30 天阶梯释放、0.01 SOL 发币费、加池恰好 5 SOL、回购单轮 5 SOL 上限、分红 20–200 SOL——全部是编译期常量，链上没有任何入口能改。
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        <span className="font-semibold">可变面只有两处，且全部要 admin 签名：</span>
      </p>
      <ul className="mt-3 space-y-2 text-sm leading-7 text-black/70">
        <li>• <span className="font-semibold">admin-only setter（不含经济参数）</span>：<span className="font-mono text-xs">set_ops_owner</span> / <span className="font-mono text-xs">set_dividend_authority</span> / <span className="font-mono text-xs">set_ops</span>（三个收款地址轮换）、<span className="font-mono text-xs">set_paused</span>（全局暂停）、<span className="font-mono text-xs">set_curve_active</span> / <span className="font-mono text-xs">set_damm_active</span> / <span className="font-mono text-xs">set_exit_active</span>（白名单启停）。<span className="font-semibold">没有任何一条能改比例、金额、门槛或金库去向</span>。</li>
        <li>• <span className="font-semibold">admin 两步移交</span>：<span className="font-mono text-xs">propose_admin</span> + <span className="font-mono text-xs">accept_admin</span>，不接受单方改主。</li>
      </ul>
      <p className="mt-3 text-sm leading-7 text-black/70">
        其余指令按「谁必须签名」分三类。<span className="font-semibold">（1）admin 签名</span>：<span className="font-mono text-xs">initialize_config</span>、<span className="font-mono text-xs">create_mother_mint</span>、<span className="font-mono text-xs">allow_curve</span> / <span className="font-mono text-xs">allow_damm</span> / <span className="font-mono text-xs">allow_exit</span>。<span className="font-semibold">（2）分红签名权</span>（<span className="font-mono text-xs">config.dividend_authority</span>，主网为 Squads 运营/分红多签，不是冷钱包）：<span className="font-mono text-xs">create_dividend_round</span>、<span className="font-mono text-xs">close_round</span>。<span className="font-semibold">（3）ops 授权指令</span>（<span className="font-mono text-xs">config.ops</span>，keeper 热钥）：<span className="font-mono text-xs">burn_buyback</span>、<span className="font-mono text-xs">add_liquidity_vault</span>、<span className="font-mono text-xs">bind_pool</span>（首次绑池必须由 config.ops 签名，不是 permissionless） —— 单笔上限 5 SOL、10% 价差下限、金库起提 5 SOL，钱只能按市价买成母币并销毁、转不走；改成单签执行是为了让「什么时候买」对外不可预测。<span className="font-semibold">其余 permissionless</span>：<span className="font-mono text-xs">create_child_token</span>、<span className="font-mono text-xs">claim_curve_fees</span>、<span className="font-mono text-xs">split_mother_fees</span>、<span className="font-mono text-xs">split_child_fees</span>、<span className="font-mono text-xs">harvest_dev_vesting</span>、<span className="font-mono text-xs">claim_pool_fee</span>、<span className="font-mono text-xs">claim_dividend</span>、<span className="font-mono text-xs">sweep_ops_vault</span>（归集运营金库任何人都能触发，但收款地址只能是 <span className="font-mono text-xs">config.ops_owner</span>，除 admin 的 <span className="font-mono text-xs">set_ops_owner</span> 外没有第二条去向）。这些动作的收款地址、池地址、曲线地址全部由 <span className="font-mono text-xs">config</span> 与 <span className="font-mono text-xs">seeds</span> 钉死，调用者只能执行、不能改去向；分红的 5% 预留释放地址 <span className="font-mono text-xs">dev_beneficiary</span> 写死在 config、没有任何 setter。
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">三、Devnet 链上只读回归：全部通过</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        只读断言，不发任何交易，直接读链上账户核对设计（脚本 <span className="font-mono text-xs">scripts/_audit-v1.mjs</span>，2026-12-14 对六号世界复跑）：config 与五个金库 PDA 全部与现场推导一致，母币已登记（token_count = 4，即母币 + 3 枚已登记子币）、总量 1e15、mint 权限已弃；迁移与 5% 释放均未起跑（mother_created_at = 0、dev_released = 0），符合“母币尚未毕业”的当前事实。
      </p>
      <Table head={['编号', '断言', '结果']} rows={ZH_CHECKS} />

      <h3 className="mt-8 text-base font-bold text-black">链上事实：母币 mint 与程序账户（2026-12-14 只读复读）</h3>
      <div className="mt-3 space-y-2 rounded-xl border border-black/10 p-4 text-xs leading-6 text-black/70">
        <div><span className="font-semibold text-black">母币 mint（Devnet）</span>　<span className="font-mono">BR9VyXbLpBWc4HY4JBkmtnJK7u9M2s6E5nqhVcN1fair</span>，归属程序 <span className="font-semibold">Token-2022</span>（<span className="font-mono">TokenzQdBN…</span>），decimals 6，supply <span className="font-mono">1,000,000,000</span></div>
        <div><span className="font-semibold text-black">mintAuthority = null</span>　永不再增发</div>
        <div><span className="font-semibold text-black">freezeAuthority = null</span>　不能冻结任何持有人账户</div>
        <div><span className="font-semibold text-black">扩展 metadataPointer</span>　指向 mint 自身，authority = <span className="font-semibold">null</span></div>
        <div><span className="font-semibold text-black">扩展 tokenMetadata</span>　name <span className="font-mono">FAIR</span> / symbol <span className="font-mono">FAIR</span> / uri <span className="font-mono break-all">arweave.net/8kKv5HDEn…</span>，updateAuthority = <span className="font-semibold">null</span>（名字与 logo 指向永久不可改）</div>
        <div><span className="font-semibold text-black">程序账户 fairMPLfy…</span>　36 B，lamports <span className="font-mono">422,300</span>，恰等于该长度的最低免租额</div>
        <div><span className="font-semibold text-black">ProgramData HJSj1s…</span>　739,325 B（<span className="font-mono">739,280</span> 代码 + <span className="font-mono">45</span> B loader 头），lamports <span className="font-mono">1,904,091,475</span>，同样等于最低免租额</div>
      </div>
      <div className="mt-3 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 font-mono text-xs leading-6 text-black/70">
        <div className="break-all">node scripts/audit-mint.mjs　# 一次打印上面 7 项并自动核对免租额</div>
        <div className="break-all">solana program show fairMPLfy3Sz…JJd7f -u devnet　# 程序账户 / ProgramData 的 lamports 与 upgrade authority</div>
        <div className="break-all">spl-token display BR9VyXbLpBWc4HY4JBkmtnJK7u9M2s6E5nqhVcN1fair　# mint 权限与扩展</div>
      </div>
      <p className="mt-3 text-xs leading-6 text-black/50">
        注意：上面为 null 的三项都在 mint 侧（铸造、冻结、元数据），与程序自身的升级权无关。ProgramData 的 upgrade authority 仍是
        <span className="font-mono"> JAw2pu…4DHk</span>，程序字节仍可被替换——这一点见第一节与第五节第 2 条，不要混为一谈。
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">四、构建可复现</h2>
      <div className="mt-4 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div><span className="font-semibold">部署字节码</span>　739,280 B · sha256 <span className="font-mono break-all">55f4ac5f997d4b49f9543af62a030f2de4f8213241858d907b0aadef43e9c284</span>（slot 532,738,860）</div>
        <div><span className="font-semibold">构建来源</span>　<span className="font-mono text-xs">solana-verify build --arch v3 --base-image solanafoundation/solana-verifiable-build:4.4.1 --library-name fair_core</span>（公开镜像 commit <span className="font-mono">6e8947f</span>）；从链上下载的字节与该构建产物 sha256 完全相等</div>
        <div><span className="font-semibold">计算预算</span>　<span className="font-mono text-xs">add_liquidity_vault</span> 实测 <span className="font-semibold">146,228 CU</span>（上限 200,000，余量 53,772；2026-12-11 本地链实测，超过上限会在报价那一笔直接失败而不是静默留下残留）</div>
        <div><span className="font-semibold">池布局一致性</span>　keeper 启动时按当前网络逐条核对 cp-amm 的 Config（长度 328、判别子、owner、偏移 40 的 pool_creator_authority 必须等于 DBC 的 pool_authority）与已绑定池的 <span className="font-mono text-xs">layout_version</span>，任一不符即拒绝启动、不发出任何交易（2026-12-11 devnet 实跑：configs 1、EXIT=0）；这是为了防止主网 cp-amm 与 devnet 布局不同源却仍按旧偏移读写</div>
        <div><span className="font-semibold">可验证哈希</span>　<span className="font-mono break-all">3beb2c52df19e98827bc892c06ebf080e83c1fbd3f36a3153f7286b3e09a9fc5</span>（<span className="font-semibold">已覆盖 2026-12-14 这次部署</span>，与链上一致）</div>
        <div><span className="font-semibold">IDL</span>　sha256 <span className="font-mono break-all">cf65e50868969db6aaeba82303e19196f1ea7f258a9050837d1766b402d21dd4</span></div>
        <div><span className="font-semibold">公开源码</span>　github.com/rocakere/fairbackers · 镜像 commit <span className="font-mono">6e8947f</span>（已去密钥；构建目标 sBPFv3）</div>
        <div><span className="font-semibold">solana-verify</span>　<span className="font-semibold">本次绿标</span>：<span className="font-mono text-xs">verify-from-repo</span>（<span className="font-mono">--commit-hash 6e8947f</span> / <span className="font-mono">--arch v3</span> / 镜像 <span className="font-mono">solanafoundation/solana-verifiable-build:4.4.1</span>）输出 <span className="font-semibold">Program hash matches ✅</span>，验证记录已上链（tx <span className="font-mono break-all">5rR57C5YEg5VLEuZXH6VUScd6dpiwNYNy9rQNy7M7EkWWRj1AJhM7REMr6y9x1odvF3LGsNaVXC6nBx32sJZXDgs</span>，PDA <span className="font-mono">3i41Hjg9YtBD6tHTeWHLYZJ8jH1SUmiSjevfWw8gtEj9</span>，已更新为本次部署）。第三方前端（Solscan 等）读取该 PDA 显示 Verified 通常有延迟，以 PDA 内容与链上 hash 为准。</div>
      </div>
      <div className="mt-3 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div className="font-mono break-all">shasum -a 256 target/deploy/fair_core.so　# 应等于上表 sha256</div>
        <div className="font-mono break-all">solana program show fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f -u devnet</div>
      </div>
      <p className="mt-3 text-xs leading-6 text-black/50">
        说明：devnet 的升级权仍是团队热钥，所以这里证明的是「部署字节 = 同一份源码在同一镜像下的重建字节」，不等于「权限已放弃」。2026-12-14 这次升级有两个数、两套算法，不要当成同一个值：①把程序账户字节 `solana program dump` 落盘后算 <span className="font-semibold">sha256</span>，等于 <span className="font-mono">55f4ac5f…</span>（这是原始字节的哈希）；②`solana-verify get-program-hash` 输出 <span className="font-mono">3beb2c52…</span>（这是 solana-verify 对可执行文件的哈希口径，不是 sha256），并与 PDA <span className="font-mono">3i41Hjg9…</span> 记录的构建参数一致。两个数不同是正常的，相同才说明算错了。主网顺序固定：同 ID 部署 → 对新 ID 重跑 solana-verify 绿标（同样 `--arch v3`）→ 把升级权移交 2/3 多签（弃权是之后单独一步）。
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">五、已知限制（如实披露）</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-black/70">
        <p><span className="font-semibold text-black">1. 无第三方审计。</span>内部审查不能替代外部审计；主网前若有预算应补，没有则如实标注。</p>
        <p><span className="font-semibold text-black">2. 升级权未弃权，这是本版最大的单点信任。</span>弃权前，程序可被部署钥替换字节，“经济参数不可变”的保证依赖“不升级”这一行为承诺，而不是链上约束。核查方法：看 ProgramData 的 upgrade authority（上表地址）。核实到它被换成多签或烧成 none 之前，请按可撤换对待。</p>
        <p><span className="font-semibold text-black">3. admin 仍然是一把单签。</span>六个 setter 与开轮、白名单、母币铸造都在同一把 admin 上。主网灰度期保留单签，运行稳定后再移交 2/3 多签（Squads v4）；移交前 devnet 与主网都是单签。</p>
        <p><span className="font-semibold text-black">4. 5% 预留地址写死，不可轮换。</span><span className="font-mono text-xs">dev_beneficiary</span> 在 initialize_config 时写入，没有 setter；写错只能弃掉这 5%。</p>
        <p><span className="font-semibold text-black">5. 分红是申领制，不是自动打款。</span>拆桶由任何人触发；回购与加池只能由 config.ops 签名执行；分红需要持有人自己提交 proof 领取，小额持有人领取可能因租金不划算，这是设计取舍。</p>
        <p><span className="font-semibold text-black">6. 上线初期流动性薄、开盘 MEV 客观存在。</span>迁移与建池在同一条曲线进程内完成，不存在笔内夹子；跨交易抢跑无法消除。</p>
        <p><span className="font-semibold text-black">7. 绿标已覆盖 2026-12-14 本次部署，但升级不会自动延续它，且构建目标受链上门禁约束。</span>本次用公开镜像 <span className="font-mono text-xs">solanafoundation/solana-verifiable-build:4.4.1</span> 加 <span className="font-mono text-xs">--arch v3</span> 重建，可验证哈希 <span className="font-mono text-xs">3beb2c52…</span> 与链上 739,280 B 部署完全相等，记录已写入 verify PDA <span className="font-mono text-xs">3i41Hjg9…</span>。需要注意：devnet 当前会拒绝非 sBPFv3 目标构建的升级（实测报 <span className="font-mono text-xs">Detected sbpf_version required by the executable which are not enabled</span>，v0/v1 产物无法上线），所以主网部署前必须先确认目标集群的 sBPF 门禁状态，并按 <span className="font-mono text-xs">--arch v3</span> 构建；主网部署后还必须对新 Program ID 重跑一次绿标。</p>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">六、如何自证</h2>
      <div className="mt-4 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div className="font-mono">solana program show fairMPLfy3SzF…JJd7f -u devnet　# ProgramData owner 与 upgrade authority</div>
        <div className="font-mono">node scripts/_audit-v1.mjs　# 24 条只读断言，逐条打印 PASS/FAIL</div>
        <div className="font-mono">grep -rn &quot;pub fn set_&quot; programs/fair-core/src/　# 预期：恰好 6 条，全部 admin-only</div>
        <div className="font-mono">grep -n &quot;require_keys_eq!(&quot; programs/fair-core/src/　# 每个 set_* 都由它卡签名</div>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">七、带外锚</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-black/70">
        <p>
          官网与 DNS 都可能被劫持，所以关键事实另写一份直传 Arweave L1（落块即不可改）。签名前请把钱包弹窗里的程序 ID 与锚点里的
          <span className="font-mono"> program_id </span>核对；不一致就停止签名。
        </p>
        <div className="space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
          <div className="font-semibold text-black">
            当前主网清单：<a className="break-all font-mono underline" href="https://fairbackers.com/anchor-manifest.json" target="_blank" rel="noopener noreferrer">https://fairbackers.com/anchor-manifest.json</a>
            <span className="font-normal">（network=mainnet、v1，母币 mint 65Gfc7s…fair 已发行，metadata v4 的 anchor_manifest 指向此入口）</span>
          </div>
          <div>
            主网清单 Arweave L1 永久锚：<a className="break-all font-mono text-purple-700 underline" href="https://arweave.net/UuGbNMgUhCDny9JKRnhcdA9gLEEBFCHR12oFQvmq3i4" target="_blank" rel="noopener noreferrer">https://arweave.net/UuGbNMgUhCDny9JKRnhcdA9gLEEBFCHR12oFQvmq3i4</a>
            <span className="font-mono">（sha256 5aaf48c8ee1dd053e0297befbe04267682b1723f0a63359519005975394a5320，7,310 B 规范 LF，2026-12-24 L1 已落块且哈希一致）</span>
          </div>
          <div>
            当前正式 metadata v4（主网九要素）：<a className="break-all font-mono text-purple-700 underline" href="https://arweave.net/0eV5z4TUiM9l48VbCngHpp5dlFkdEMyuFhafkaYMEnA" target="_blank" rel="noopener noreferrer">https://arweave.net/0eV5z4TUiM9l48VbCngHpp5dlFkdEMyuFhafkaYMEnA</a>
            <span className="font-mono">（sha256 e9fbce3a…2e479c，2,258 B，name Fairbackers / symbol FAIR，GitHub → github.com/rocakere/fairbackers）</span>
          </div>
          <div className="text-black/50">以下为 Devnet 六号世界历史验证证据，不是主网当前状态：</div>
          <div>
            世界清单 anchor-manifest.json（六号世界历史）：
            <a className="break-all font-mono text-purple-700 underline" href="https://arweave.net/gDTaMV2EBDcWSofFHEPaxwGzkzFO9H4fFFlFb1jLpyU" target="_blank" rel="noopener noreferrer">
              https://arweave.net/gDTaMV2EBDcWSofFHEPaxwGzkzFO9H4fFFlFb1jLpyU
            </a>
          </div>
          <div>sha256：<span className="break-all font-mono">24c4a30dcc661edbcdb1be6d4bce85fe87f9956facda857d18cb14f7e3762137</span>（5,473 B，2026-12-12 落块 2061017）</div>
          <div>历史锚内记：program_id <span className="font-mono">fairMPLfy…</span>、ProgramData 739,325 B / 程序体 739,280 B、可执行哈希 <span className="font-mono">3beb2c52…</span>、公开源提交 <span className="font-mono">6e8947f</span>、verify PDA <span className="font-mono">3i41Hjg9…</span>（镜像 4.4.1，--arch v3）</div>
          <div>说明：本站 <span className="font-mono">/anchor-manifest.json</span> 现为主网 v1 实时清单（母币已发行），不再与上述 Devnet 历史 Arweave 字节一致。</div>
          <div>
            Devnet 历史母币 metadata fair.json（名称 / 符号 / logo，updateAuthority = null）：
            <a className="break-all font-mono text-purple-700 underline" href="https://arweave.net/8kKv5HDEn774EQQyUmsf1FY_O-AHE-RpSh9XwRfMT2o" target="_blank" rel="noopener noreferrer">
              https://arweave.net/8kKv5HDEn774EQQyUmsf1FY_O-AHE-RpSh9XwRfMT2o
            </a>
            <span className="font-mono"> （sha256 f9643649…，432 B，2026-12-09 落块 2059024）</span>
          </div>
          <div className="text-amber-800">五号世界（<span className="font-mono">481b8p…</span>）的旧清单已废止，只作历史记录留在 Arweave 上，不再作为本页依据。</div>
        </div>
        <p>
          另有代码层防线：页面每次加载都由 PROGRAM_ID 现场推导 config（及金库）PDA，与配置值及链上 owner 比对；任何不一致会全站红条并停止一切签名交互。
          该防线能自曝单个地址被篡改；PROGRAM_ID 被整体替换的情形由带外锚兜底。
        </p>
      </div>

      <p className="mt-10 text-xs leading-6 text-black/40">
        安全问题请通过 @rocake118（Telegram）提交；核实后按严重等级给付赏金。本页内容随每次代码与链上状态变化更新。
      </p>
    </main>
  );
}

function EnBody() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-purple-700">SECURITY · v1</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">Security Review &amp; Verifiability</h1>
      <p className="mt-4 text-sm text-gray-500">Internal review plus on-chain read-only regression — every data point is reproducible. No third-party audit yet.</p>

      <div className="mt-6 flex flex-wrap items-center gap-2 print:hidden">
        <a
          href="/audit-en.pdf?v=3b"
          download="FAIR-Security-Review-en-v1.pdf"
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-purple-600 to-purple-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:shadow-lg"
        >
          ↓ Download PDF
        </a>
        <a
          href={REPO_SITE}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-4 py-2.5 text-sm font-semibold text-black/70 hover:bg-black/5"
        >
          Site source ↗
        </a>
      </div>

      <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900">
        <span className="font-semibold">Status:</span> this page reports an <strong>internal review plus a Devnet on-chain regression</strong>. It is <strong>not</strong> a third-party audit report. No external audit (OtterSec / Neodyme / Halborn grade) has been commissioned; this page will be updated when one is signed and published. Do not treat this page as an endorsement.
      </div>

      <div className="mt-4 rounded-xl border border-purple-200 bg-purple-50 p-4 text-xs leading-6 text-purple-950">
        <span className="font-semibold">Current mainnet status (updated 2026-12-26):</span>
        The Fairbackers (FAIR) mother token launched on mainnet on 2026-12-25 in transaction <span className="font-mono break-all">LBMLh4GPWNwpTeGGjh8Zs6QgwzuoguUEozH5YqofvcCLCMMcveDEHHmzjwhRtuQ3eFBnPkVQNfs45TYBN13GjQq</span> (slot <span className="font-mono">485,827,675</span>): mint <span className="font-mono break-all">65Gfc7sUzok8d9CLaYBB7s1zEULbWrVQqRUzzxRRfair</span> is Token-2022 owned, supply 1,000,000,000, decimals 6, and <span className="font-semibold">both mint and freeze authority are revoked</span>; the curve pool <span className="font-mono break-all">HvpLHmeGTAx5LCG1C1HSMozz5PYzaQ7WfoTQ5jSwY8dw</span> is owned by the DBC program (mother DBC table <span className="font-mono break-all">Ek74sG6k3dG6byFGB8H16az2MP5yqr8F6hmXQAtNLqwv</span>). As of today the curve holds roughly <span className="font-semibold">28.72 SOL</span> (7.2% of the 400 SOL threshold) and has not graduated: <span className="font-mono">config.mother_created_at = 0</span>, <span className="font-mono">config.dev_released = 0</span> (the 5% vesting clock has not started) and <span className="font-mono">config.token_count = 3</span> (mother plus two children); <span className="font-mono">config.paused = false</span> (read directly on chain) and the pool traded normally today. The FAIR program is deployed on Solana mainnet at Program ID <span className="font-mono">fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f</span>. Mainnet upgrade authority (also config.admin) is cold wallet 1 <span className="font-mono break-all">9G94KPpvS297Fk9DgH8oi1aif2hbBkdEqutWiV6HnoCb</span>. Whitelist registration and enable/disable (allow_* / set_*_active) are admin permissions; config.dividend_authority and config.ops_owner are the Squads v4 operations/dividend multisig; config.ops is the keeper hot key and is limited to bind_pool / burn_buyback / add_liquidity_vault. The DBC and CP-AMM programs remain upgradeable by external authority <span className="font-mono break-all">JADaUV8kvDpDbJr55wxXJHVaBS3VCj8thZZHjfeuCVLd</span>. The executable remains <span className="font-mono">55f4ac5f…c284</span> (739,280 B). Initial mainnet deployment slot <span className="font-mono">482,633,638</span> (initial_deploy_tx <span className="font-mono break-all">66LeXwUKv4wbBY16z73BBrUAtzWcBZ6VcuZEeAgSZW7K4A6C7ub9fA9CNEKjGQTFdVvMPt47gDGb9eqgWztYNoHM</span>; <span className="font-semibold">upgrade_tx is null — there is no upgrade transaction</span>). Real mainnet verification record: verify PDA <span className="font-mono break-all">Fs9heSEr49F2LBB3AenptQc2aZguucsxzrteVmAzhyLi</span>, verification tx <span className="font-mono break-all">QZbJJkCKxK3esfVmkuSfctMNimkBvhSJ7tDUcLjqewUTwxn4q8s4afvwLwVJDnNNyc1fcMuX5pE6BzqR6jkPke2</span> (slot <span className="font-mono">482,677,425</span>). Transaction <span className="font-mono break-all">fKHaT7Hu3Fj43f1VW93LKP7oBmCP986GDgdFyyjyX6QTDFWe3ogkV38oce5vmyNiTYTGebnQ1B111BTHSebJanF</span> (slot <span className="font-mono">482,686,853</span>) is a Security.txt write and is neither a program upgrade nor a verification transaction. Sections 1, 3, 4 and 7 below retain Devnet historical verification evidence and <span className="font-semibold">must not be read as current mainnet state</span>; the live mainnet manifest is <a className="font-mono underline" href="https://fairbackers.com/anchor-manifest.json">https://fairbackers.com/anchor-manifest.json</a>.
      </div>

      <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-xs leading-6 text-red-900">
        <span className="font-semibold">Deprecated pool / old mint notice (2026-12-18):</span>
        the accidentally created mainnet pool <span className="font-mono break-all">4a6PFxN7e1xd9rSraKdPy7UxYHuXgLU7addcxCwLfcSK</span> and old mint <span className="font-mono break-all">6rJ2yXLVbuyhNQrJBdCYgQEXw7tcyojqiqYYfKMnPGAs</span> are not part of the official FAIR launch. They are isolated from the site and keeper and permanently deprecated; do not buy, provide liquidity, or interact. The old pool cannot be closed on-chain, so any entry still showing it is unofficial.
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">1. Scope and version</h2>
      <div className="mt-4 space-y-2 rounded-xl border border-black/10 p-4 text-xs leading-6 text-black/70">
        <div><span className="font-semibold text-black">Program</span> fair-core (Anchor, 25 instructions; no set_params / close / migrate / set_upgrade_authority)</div>
        <div><span className="font-semibold text-black">Devnet program</span> <span className="font-mono">fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f</span> (world 6, same-ID upgrade to v1 candidate B on 2026-12-14)</div>
        <div><span className="font-semibold text-black">ProgramData</span> <span className="font-mono">HJSj1sjnHrHvPTLoEZvDdNeB3p7gsoqusEHS1XS5XbpS</span></div>
        <div><span className="font-semibold text-black">Upgrade authority</span> <span className="font-mono">JAw2puwRMQ3z29sv7LnHn5x12SprJfVhCg6qQUeq4DHk</span> (team deploy key; single key during the grey period, moved to a 2-of-3 multisig once stable — <span className="font-semibold">not revoked today</span>)</div>
        <div><span className="font-semibold text-black">[history] world 5</span> <span className="font-mono line-through">481b8pBnm5wf3Zsku11LFW7SeSw5dnigE5oFYjMv69PY</span> (superseded 2026-12-09 — do not interact)</div>
        <div><span className="font-semibold text-black">[history] world 4</span> <span className="font-mono line-through">9CV11MupjwxtFfgm5tF47XR85eBRoceBSJvTFSeXEy5j</span> (closed — do not interact)</div>
        <div><span className="font-semibold text-black">Production bytecode</span> 739,280 B · sha256 <span className="font-mono break-all">55f4ac5f997d4b49f9543af62a030f2de4f8213241858d907b0aadef43e9c284</span> (official image <span className="font-mono text-xs">solana-verifiable-build:4.4.1</span> with <span className="font-mono text-xs">--arch v3</span>, same-ID upgrade on 2026-12-14, slot 532,738,860)</div>
        <div><span className="font-semibold text-black">Method</span> line-by-line authority review + constant table check + 24 read-only Devnet assertions</div>
        <div><span className="font-semibold text-black">Conclusion</span> on-chain state matches the source; the mutable surface is six admin-only setters plus two-step admin transfer; the upgrade authority is retained and disclosed as a risk</div>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">2. Authority boundaries (25 instructions)</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        <span className="font-semibold">Economics are immutable:</span> mother 40/30/20/10, child 85/10/5, mother curve 65/30/5, child curve 70/30/0, 1.5% curve fee / 0.5% post-migration fee, the 400 SOL migration gate, the 5% reserve (180-day cliff + 10 stepped 30-day releases), the 0.01 SOL launch fee, the exact 5 SOL top-up step, the 5 SOL buyback cap and the 20–200 SOL dividend band are all compile-time constants with no on-chain entry point.
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        <span className="font-semibold">Two mutable surfaces, both admin-signed:</span>
      </p>
      <ul className="mt-3 space-y-2 text-sm leading-7 text-black/70">
        <li>• <span className="font-semibold">Admin-only setters (no economic parameters)</span>: <span className="font-mono text-xs">set_ops_owner</span> / <span className="font-mono text-xs">set_dividend_authority</span> / <span className="font-mono text-xs">set_ops</span> (rotating the three receiving addresses), <span className="font-mono text-xs">set_paused</span> (global pause), <span className="font-mono text-xs">set_curve_active</span> / <span className="font-mono text-xs">set_damm_active</span> / <span className="font-mono text-xs">set_exit_active</span> (whitelist enable/disable). <span className="font-semibold">None of them can change a ratio, an amount, a threshold or a vault destination.</span></li>
        <li>• <span className="font-semibold">Two-step admin transfer</span>: <span className="font-mono text-xs">propose_admin</span> + <span className="font-mono text-xs">accept_admin</span> — no unilateral handover.</li>
      </ul>
      <p className="mt-3 text-sm leading-7 text-black/70">
        The rest of the instruction surface works for the protocol and splits into three signer classes. <span className="font-semibold">(1) admin-signed</span>: <span className="font-mono text-xs">initialize_config</span>, <span className="font-mono text-xs">create_mother_mint</span>, <span className="font-mono text-xs">allow_curve</span> / <span className="font-mono text-xs">allow_damm</span> / <span className="font-mono text-xs">allow_exit</span>. <span className="font-semibold">(2) dividend authority</span> (<span className="font-mono text-xs">config.dividend_authority</span>; on mainnet this is the Squads operations/dividend multisig, not a cold wallet): <span className="font-mono text-xs">create_dividend_round</span>, <span className="font-mono text-xs">close_round</span>. <span className="font-semibold">(3) ops-authorized instructions</span> (<span className="font-mono text-xs">config.ops</span>, keeper hot key): <span className="font-mono text-xs">burn_buyback</span>, <span className="font-mono text-xs">add_liquidity_vault</span>, <span className="font-mono text-xs">bind_pool</span> (first pool binding requires the config.ops signature and is not permissionless) — 5 SOL per call cap, 10% price floor, 5 SOL vault minimum; the money can only buy the mother coin at market and burn it, never be redirected, and single-signer execution keeps the timing unpredictable. Permissionless: <span className="font-mono text-xs">create_child_token</span>, <span className="font-mono text-xs">claim_curve_fees</span>, <span className="font-mono text-xs">split_mother_fees</span>, <span className="font-mono text-xs">split_child_fees</span>, <span className="font-mono text-xs">harvest_dev_vesting</span>, <span className="font-mono text-xs">claim_pool_fee</span>, <span className="font-mono text-xs">claim_dividend</span>, <span className="font-mono text-xs">sweep_ops_vault</span> (anyone may sweep the operations vault, but the only recipient is <span className="font-mono text-xs">config.ops_owner</span>; the sole way to change it is the admin-signed <span className="font-mono text-xs">set_ops_owner</span>). Every destination, pool and curve address is pinned by <span className="font-mono text-xs">config</span> and <span className="font-mono text-xs">seeds</span>: a caller can execute but never redirect. The 5% reserve recipient <span className="font-mono text-xs">dev_beneficiary</span> is written into config with no setter.
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">3. Devnet read-only regression: all passing</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        Read-only assertions — no transaction is sent. The script reads on-chain accounts and checks them against the design (<span className="font-mono text-xs">scripts/_audit-v1.mjs</span>, re-run against world 6 on 2026-12-14): config and all five vault PDAs match the values derived locally; the mother is registered (token_count = 4, i.e. mother plus three registered children) with a 1e15 supply and a revoked mint authority; migration and the 5% clock have not started (mother_created_at = 0, dev_released = 0), which matches the fact that the mother has not graduated yet.
      </p>
      <Table head={['ID', 'Assertion', 'Result']} rows={EN_CHECKS} />

      <h3 className="mt-8 text-base font-bold text-black">On-chain facts: mother mint and program accounts (read-only, re-checked 2026-12-14)</h3>
      <div className="mt-3 space-y-2 rounded-xl border border-black/10 p-4 text-xs leading-6 text-black/70">
        <div><span className="font-semibold text-black">Mother mint (Devnet)</span> <span className="font-mono">BR9VyXbLpBWc4HY4JBkmtnJK7u9M2s6E5nqhVcN1fair</span>, owned by the <span className="font-semibold">Token-2022</span> program (<span className="font-mono">TokenzQdBN…</span>), decimals 6, supply <span className="font-mono">1,000,000,000</span></div>
        <div><span className="font-semibold text-black">mintAuthority = null</span> — no further issuance is possible</div>
        <div><span className="font-semibold text-black">freezeAuthority = null</span> — no holder account can be frozen</div>
        <div><span className="font-semibold text-black">metadataPointer extension</span> — points at the mint itself, authority = <span className="font-semibold">null</span></div>
        <div><span className="font-semibold text-black">tokenMetadata extension</span> — name <span className="font-mono">FAIR</span> / symbol <span className="font-mono">FAIR</span> / uri <span className="font-mono break-all">arweave.net/8kKv5HDEn…</span>, updateAuthority = <span className="font-semibold">null</span> (name and logo target are permanent)</div>
        <div><span className="font-semibold text-black">Program account fairMPLfy…</span> — 36 B, lamports <span className="font-mono">422,300</span>, exactly the rent-exempt minimum for that size</div>
        <div><span className="font-semibold text-black">ProgramData HJSj1s…</span> — 739,325 B (<span className="font-mono">739,280</span> code + <span className="font-mono">45</span> B loader header), lamports <span className="font-mono">1,904,091,475</span>, also exactly rent-exempt</div>
      </div>
      <div className="mt-3 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 font-mono text-xs leading-6 text-black/70">
        <div className="break-all">node scripts/audit-mint.mjs&nbsp;&nbsp;# prints all 7 items and checks the rent floor</div>
        <div className="break-all">solana program show fairMPLfy3Sz…JJd7f -u devnet&nbsp;&nbsp;# program / ProgramData lamports and upgrade authority</div>
        <div className="break-all">spl-token display BR9VyXbLpBWc4HY4JBkmtnJK7u9M2s6E5nqhVcN1fair&nbsp;&nbsp;# mint authorities and extensions</div>
      </div>
      <p className="mt-3 text-xs leading-6 text-black/50">
        Note: those three null authorities all live on the mint side (issuance, freeze, metadata) and say nothing about the program&apos;s own upgrade right. ProgramData is still controlled by
        <span className="font-mono"> JAw2pu…4DHk</span>, so the bytecode can still be replaced — see section 1 and section 5 item 2; the two are not the same thing.
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">4. Reproducible build</h2>
      <div className="mt-4 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div><span className="font-semibold">Deployed bytecode</span> 739,280 B · sha256 <span className="font-mono break-all">55f4ac5f997d4b49f9543af62a030f2de4f8213241858d907b0aadef43e9c284</span> (slot 532,738,860)</div>
        <div><span className="font-semibold">Build source</span> <span className="font-mono text-xs">solana-verify build --arch v3 --base-image solanafoundation/solana-verifiable-build:4.4.1 --library-name fair_core</span> (public mirror commit <span className="font-mono">6e8947f</span>); the bytes downloaded from chain hash identically to that build</div>
        <div><span className="font-semibold">Compute budget</span> <span className="font-mono text-xs">add_liquidity_vault</span> measured at <span className="font-semibold">146,228 CU</span> (ceiling 200,000, headroom 53,772; measured on the local validator on 2026-12-11 — exceeding the ceiling fails the quoting transaction instead of silently leaving a residue)</div>
        <div><span className="font-semibold">Pool layout consistency</span> On startup the keeper re-checks, against the current cluster, the cp-amm Config (length 328, discriminator, owner, and the <span className="font-mono text-xs">pool_creator_authority</span> at offset 40 must equal DBC&apos;s <span className="font-mono text-xs">pool_authority</span>) plus <span className="font-mono text-xs">layout_version</span> of every bound pool, and refuses to start — sending no transaction at all — if any check fails (devnet run on 2026-12-11: configs 1, EXIT=0). This exists so a mainnet cp-amm whose layout differs from devnet can never be read through stale offsets.</div>
        <div><span className="font-semibold">Verifiable hash</span> <span className="font-mono break-all">3beb2c52df19e98827bc892c06ebf080e83c1fbd3f36a3153f7286b3e09a9fc5</span> (<span className="font-semibold">now covers the 2026-12-14 deployment</span>; equals the on-chain hash)</div>
        <div><span className="font-semibold">IDL</span> sha256 <span className="font-mono break-all">cf65e50868969db6aaeba82303e19196f1ea7f258a9050837d1766b402d21dd4</span></div>
        <div><span className="font-semibold">Public source</span> github.com/rocakere/fairbackers · mirror commit <span className="font-mono">6e8947f</span> (key-free; build target sBPFv3)</div>
        <div><span className="font-semibold">solana-verify</span> <span className="font-semibold">current badge</span>: <span className="font-mono text-xs">verify-from-repo</span> (<span className="font-mono">--commit-hash 6e8947f</span> / <span className="font-mono">--arch v3</span> / image <span className="font-mono">solanafoundation/solana-verifiable-build:4.4.1</span>) reported <span className="font-semibold">Program hash matches ✅</span> and wrote the record on-chain (tx <span className="font-mono break-all">5rR57C5YEg5VLEuZXH6VUScd6dpiwNYNy9rQNy7M7EkWWRj1AJhM7REMr6y9x1odvF3LGsNaVXC6nBx32sJZXDgs</span>, PDA <span className="font-mono">3i41Hjg9YtBD6tHTeWHLYZJ8jH1SUmiSjevfWw8gtEj9</span>, updated for this deployment). Third-party front-ends (Solscan etc.) may lag when showing the Verified badge — trust the PDA contents and the on-chain hash.</div>
      </div>
      <div className="mt-3 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div className="font-mono break-all">shasum -a 256 target/deploy/fair_core.so　# must equal the hash above</div>
        <div className="font-mono break-all">solana program show fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f -u devnet</div>
      </div>
      <p className="mt-3 text-xs leading-6 text-black/50">
        Note: the devnet upgrade authority is still a team hot key, so this proves “deployed bytes = the same source rebuilt with the same image”, not “authority is gone”. For the 2026-12-14 upgrade the reproducible check is either dumping the program account bytes and hashing them with <span className="font-semibold">sha256</span> (must be <span className="font-mono">55f4ac5f…</span>) or <span className="font-mono">solana-verify get-program-hash</span> (must be <span className="font-mono">3beb2c52…</span> — a different hash scheme, not sha256 — matching the build args stored in PDA <span className="font-mono">3i41Hjg9…</span>). The mainnet order is fixed: same-ID deploy → re-run solana-verify against the new program ID (same <span className="font-mono">--arch v3</span>) → hand the upgrade authority to a 2-of-3 multisig (revocation is a separate later step).
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">5. Known limitations (disclosed)</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-black/70">
        <p><span className="font-semibold text-black">1. No third-party audit.</span> An internal review cannot replace an external one; commission one before mainnet if budget allows, otherwise keep saying so.</p>
        <p><span className="font-semibold text-black">2. The upgrade authority is retained — the single biggest trust assumption in this version.</span> Until it is revoked, the deploy key can replace the program’s bytes, so “immutable economics” rests on a promise not to upgrade rather than on an on-chain constraint. How to check: look at the ProgramData upgrade authority (address above). Treat it as replaceable until you see a multisig or none.</p>
        <p><span className="font-semibold text-black">3. Admin is still a single key.</span> The admin-only setters, dividend round creation, whitelisting and the mother mint all sit behind that one key. Mainnet plans a 2-of-3 multisig (Squads v4); until then both devnet and mainnet are single-signer.</p>
        <p><span className="font-semibold text-black">4. The 5% recipient is hardcoded.</span> <span className="font-mono text-xs">dev_beneficiary</span> is written at initialize_config with no setter; get it wrong and that 5% is lost.</p>
        <p><span className="font-semibold text-black">5. Dividends are claim-based.</span> Bucket splits can be triggered by anyone; buyback-and-burn and liquidity top-ups can only be signed by config.ops; dividends need the holder to submit a Merkle proof, and claiming may not be worth the rent for small holders — a deliberate trade-off.</p>
        <p><span className="font-semibold text-black">6. Thin liquidity early and cross-transaction MEV.</span> Migration and pool creation settle inside one curve transaction, so there is no in-transaction sandwich; cross-transaction front-running cannot be removed.</p>
        <p><span className="font-semibold text-black">7. The badge now covers the 2026-12-14 deployment, but it does not survive an upgrade and the build target is gated by the cluster.</span> This build used the public image <span className="font-mono text-xs">solanafoundation/solana-verifiable-build:4.4.1</span> with <span className="font-mono text-xs">--arch v3</span>; verifiable hash <span className="font-mono text-xs">3beb2c52…</span> equals the 739,280 B deployment on chain, and the record sits in verify PDA <span className="font-mono text-xs">3i41Hjg9…</span>. Caveat: devnet currently rejects upgrades built for non-sBPFv3 targets (observed as <span className="font-mono text-xs">Detected sbpf_version required by the executable which are not enabled</span>; v0/v1 artifacts cannot go live). Before the mainnet deploy, confirm the target cluster’s sBPF gate and build with <span className="font-mono text-xs">--arch v3</span>; after it, the badge must be re-run against the new program ID.</p>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">6. Verify it yourself</h2>
      <div className="mt-4 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div className="font-mono">solana program show fairMPLfy3SzF…JJd7f -u devnet　# ProgramData owner and upgrade authority</div>
        <div className="font-mono">node scripts/_audit-v1.mjs　# 20 read-only assertions, PASS/FAIL per line</div>
        <div className="font-mono">grep -rn &quot;pub fn set_&quot; programs/fair-core/src/　# expect exactly 6, all admin-only</div>
        <div className="font-mono">grep -n &quot;require_keys_eq!(&quot; programs/fair-core/src/　# every set_* is gated by it</div>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">7. Out-of-band anchor</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-black/70">
        <p>
          The site and DNS can both be hijacked, so the key facts are also written to Arweave L1, where a mined block cannot be altered. Before signing, compare the program ID in your wallet prompt with
          <span className="font-mono"> program_id </span> in the anchor; stop if they differ.
        </p>
        <div className="space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
          <div className="font-semibold text-black">
            Current mainnet manifest: <a className="break-all font-mono underline" href="https://fairbackers.com/anchor-manifest.json" target="_blank" rel="noopener noreferrer">https://fairbackers.com/anchor-manifest.json</a>
            <span className="font-normal"> (network=mainnet, v1, mother mint 65Gfc7s…fair already issued; the metadata v4 anchor_manifest URL points here)</span>
          </div>
          <div>
            Mainnet manifest Arweave L1 permanent anchor: <a className="break-all font-mono text-purple-700 underline" href="https://arweave.net/UuGbNMgUhCDny9JKRnhcdA9gLEEBFCHR12oFQvmq3i4" target="_blank" rel="noopener noreferrer">https://arweave.net/UuGbNMgUhCDny9JKRnhcdA9gLEEBFCHR12oFQvmq3i4</a>
            <span className="font-mono"> (sha256 5aaf48c8ee1dd053e0297befbe04267682b1723f0a63359519005975394a5320, 7,310 B canonical LF, mined on L1 with matching sha256 on 2026-12-24)</span>
          </div>
          <div>
            Current official metadata v4 (mainnet, nine required elements): <a className="break-all font-mono text-purple-700 underline" href="https://arweave.net/0eV5z4TUiM9l48VbCngHpp5dlFkdEMyuFhafkaYMEnA" target="_blank" rel="noopener noreferrer">https://arweave.net/0eV5z4TUiM9l48VbCngHpp5dlFkdEMyuFhafkaYMEnA</a>
            <span className="font-mono"> (sha256 e9fbce3a…2e479c, 2,258 B, name Fairbackers / symbol FAIR, GitHub → github.com/rocakere/fairbackers)</span>
          </div>
          <div className="text-black/50">The following is Devnet world-6 historical verification evidence, not current mainnet state:</div>
          <div>
            World manifest anchor-manifest.json (world-6 history):
            <a className="break-all font-mono text-purple-700 underline" href="https://arweave.net/gDTaMV2EBDcWSofFHEPaxwGzkzFO9H4fFFlFb1jLpyU" target="_blank" rel="noopener noreferrer">
              https://arweave.net/gDTaMV2EBDcWSofFHEPaxwGzkzFO9H4fFFlFb1jLpyU
            </a>
          </div>
          <div>sha256: <span className="break-all font-mono">24c4a30dcc661edbcdb1be6d4bce85fe87f9956facda857d18cb14f7e3762137</span> (5,473 B, mined in block 2061017 on 2026-12-12)</div>
          <div>Historical anchor records: program_id <span className="font-mono">fairMPLfy…</span>, ProgramData 739,325 B / program 739,280 B, executable hash <span className="font-mono">3beb2c52…</span>, public source commit <span className="font-mono">6e8947f</span> and verify PDA <span className="font-mono">3i41Hjg9…</span> (image 4.4.1, --arch v3).</div>
          <div>Note: this site&apos;s <span className="font-mono">/anchor-manifest.json</span> is now the live mainnet v1 manifest (mother token issued) and no longer matches the Devnet historical Arweave bytes above.</div>
          <div>
            Devnet historical mother metadata fair.json (name / symbol / logo, updateAuthority = null):
            <a className="break-all font-mono text-purple-700 underline" href="https://arweave.net/8kKv5HDEn774EQQyUmsf1FY_O-AHE-RpSh9XwRfMT2o" target="_blank" rel="noopener noreferrer">
              https://arweave.net/8kKv5HDEn774EQQyUmsf1FY_O-AHE-RpSh9XwRfMT2o
            </a>
            <span className="font-mono"> (sha256 f9643649…, 432 B, block 2059024 on 2026-12-09)</span>
          </div>
          <div className="text-amber-800">The world-5 manifest (<span className="font-mono">481b8p…</span>) is retired; it stays on Arweave as history only and is no longer cited here.</div>
        </div>
        <p>
          There is also a code-level guard: on every load the site derives the config (and vault) PDAs from PROGRAM_ID and compares them with the configured values and on-chain owners; any mismatch raises a site-wide red banner and disables all signing.
          That guard exposes a tampered address; a wholesale PROGRAM_ID swap is covered by the out-of-band anchor.
        </p>
      </div>

      <p className="mt-10 text-xs leading-6 text-black/40">
        Report security issues to @rocake118 (Telegram); bounties are paid by severity after verification. This page is updated whenever the code or on-chain state changes.
      </p>
    </main>
  );
}
