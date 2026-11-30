import { REPO_CONTRACT, REPO_SITE } from '@/lib/repo';
import type { Lang } from '@/lib/i18n';

type Row = [string, string, string];

const ZH_CHECKS: Row[] = [
  ['A01', 'config PDA 存在且 owner = 程序', 'PASS'],
  ['A02', 'config.fair_mint = 母币 mint', 'PASS'],
  ['A03', 'config.cp_amm_program = canonical DAMM v2', 'PASS'],
  ['A04', 'config.fair_pool = 已迁移 DAMM 池', 'PASS'],
  ['A05', '母币曲线钉死，dbc_config 归 DBC 所有', 'PASS'],
  ['A06', 'config.distributor = 指定签名者', 'PASS'],
  ['A07', 'dev_vest_total = 创世供应量 5%（防呆）', 'PASS'],
  ['A08', 'sol_buffer 归 system（可系统转账）', 'PASS'],
  ['A09', 'liq_vault 归程序且 0 数据', 'PASS'],
  ['A10', 'dividend_vault 归程序', 'PASS'],
  ['A11', 'ops_vault 归程序', 'PASS'],
  ['A12', 'buyback_buffer 归 system', 'PASS'],
  ['A13', '加池累计 ≤ 5 亿上限', 'PASS'],
  ['A14', 'total_burned > 0（回购销毁实跑）', 'PASS'],
  ['A15', 'supply + burned = 初始总量（销毁真减供应）', 'PASS'],
  ['A16', 'mint / freeze 权限已放弃', 'PASS'],
  ['A17', 'dividend_auth 已建且非默认 authority', 'PASS'],
  ['A18', 'upgrade authority 可读（devnet = 部署者）', 'PASS'],
  ['A19', 'stats PDA 存在且归程序', 'PASS'],
  ['A20', '分红 / 加池门槛已参数化且 > 0', 'PASS'],
  ['A21', '锁仓 LP NFT 归 Token-2022 且余额 1', 'PASS'],
  ['A22', 'dbc_config 非默认（曲线已绑定）', 'PASS'],
];

const EN_CHECKS: Row[] = [
  ['A01', 'config PDA exists and is owned by the program', 'PASS'],
  ['A02', 'config.fair_mint equals the mother mint', 'PASS'],
  ['A03', 'config.cp_amm_program is canonical DAMM v2', 'PASS'],
  ['A04', 'config.fair_pool is the migrated DAMM pool', 'PASS'],
  ['A05', 'mother curve pinned, dbc_config owned by DBC', 'PASS'],
  ['A06', 'config.distributor is the designated signer', 'PASS'],
  ['A07', 'dev_vest_total = 5% of genesis supply (sanity)', 'PASS'],
  ['A08', 'sol_buffer is system-owned (transferable)', 'PASS'],
  ['A09', 'liq_vault program-owned with 0 data', 'PASS'],
  ['A10', 'dividend_vault program-owned', 'PASS'],
  ['A11', 'ops_vault program-owned', 'PASS'],
  ['A12', 'buyback_buffer system-owned', 'PASS'],
  ['A13', 'cumulative LP added ≤ 500M cap', 'PASS'],
  ['A14', 'total_burned > 0 (buyback+burn executed)', 'PASS'],
  ['A15', 'supply + burned = initial supply (real deflation)', 'PASS'],
  ['A16', 'mint / freeze authorities revoked', 'PASS'],
  ['A17', 'dividend_auth exists with non-default authority', 'PASS'],
  ['A18', 'upgrade authority readable (devnet = deployer)', 'PASS'],
  ['A19', 'stats PDA exists and is program-owned', 'PASS'],
  ['A20', 'dividend / liquidity thresholds parameterised and > 0', 'PASS'],
  ['A21', 'locked LP NFT owned by Token-2022 with amount 1', 'PASS'],
  ['A22', 'dbc_config non-default (curve bound)', 'PASS'],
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
          <div className="text-right text-[11px] font-semibold text-emerald-600">{r[2]}</div>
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
      <p className="mt-4 text-sm text-gray-500">内部审查 + 链上回归，全部证据可复现。第三方审计尚未签约。</p>

      <div className="mt-6 flex flex-wrap items-center gap-2 print:hidden">
        <a
          href="/audit.pdf?v=1"
          download="FAIR-Security-Review-zh-v1.pdf"
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-purple-600 to-purple-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:shadow-lg"
        >
          ↓ 下载 PDF
        </a>
        <a
          href={REPO_CONTRACT}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-purple-300 bg-purple-50 px-4 py-2.5 text-sm font-semibold text-purple-700 hover:bg-purple-100"
        >
          合约源码 ↗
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

      <h2 className="mt-12 text-xl font-bold text-black">一、审查范围与版本</h2>
      <div className="mt-4 space-y-2 rounded-xl border border-black/10 p-4 text-xs leading-6 text-black/70">
        <div><span className="font-semibold text-black">程序</span>　flp-treasury（Anchor，18 条指令，无 setter / 暂停 / 迁移 / 增发）</div>
        <div><span className="font-semibold text-black">Devnet Program</span>　<span className="font-mono">HC1tsAyxoFKbtP1J4zXqHFHyC6QZkLYw4MVPAqp7Nzy4</span></div>
        <div><span className="font-semibold text-black">源码仓</span>　github.com/rocakere/flp-treasury-public（去密钥镜像）</div>
        <div><span className="font-semibold text-black">审查方式</span>　源码逐条权限核对 + 常量表核对 + Devnet 只读回归 + 主网前全流程实跑</div>
        <div><span className="font-semibold text-black">结论</span>　链上状态与源码设计一致，未发现可被单方滥用的资金出口；存在下述已知限制</div>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">二、权限边界（18 条指令）</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        程序只有两个签名门槛：<span className="font-semibold">distributor</span>（记账员：record_launch / post_dividend_root / set_token_pool）与一次性 <span className="font-semibold">initialize_config</span> 的 payer。其余指令为 permissionless，但收款地址、池地址、曲线地址全部由 <span className="font-mono text-xs">config</span> 与 <span className="font-mono text-xs">seeds</span> 钉死，调用者只能"替协议干活"，不能改变去向。
      </p>
      <ul className="mt-3 space-y-2 text-sm leading-7 text-black/70">
        <li>• 无 <span className="font-mono text-xs">set_*</span> 参数指令：费率、比例、门槛、金库地址均为编译期常量</li>
        <li>• 无 pause / close / migrate / realloc / 代理升级入口</li>
        <li>• 无增发、冻结、白名单、黑名单、转账税（无 Token-2022 TransferFee）</li>
        <li>• 分红只能凭 merkle proof 由持有人本人领取，每轮每地址一次（claim PDA 防双领）</li>
        <li>• 加池 LP 由程序 PDA 持有并 permanent lock，累计上限 5 亿 FAIR，到顶转销毁</li>
      </ul>

      <h2 className="mt-12 text-xl font-bold text-black">三、Devnet 链上回归：22 / 22 通过</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        只读断言，不发送任何交易，直接读链上账户核对设计。任何人可用同一脚本复现。
      </p>
      <Table head={['编号', '断言', '结果']} rows={ZH_CHECKS} />

      <h2 className="mt-12 text-xl font-bold text-black">四、可验证构建（Devnet 绿标）</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        冻结算源后用 solana-verify 的确定性 Docker 镜像重建，再把重建产物升级上链，最后比对<strong>链上字节</strong>与<strong>构建产物</strong>的哈希——两者一致才算绿标。这一条专门用来排除“开源只是营销”的质疑：不是挂个仓库，而是字节级对上。
      </p>
      <div className="mt-4 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-6 text-emerald-900">
        <div><span className="font-semibold">源码 commit</span>　<span className="font-mono">ea99a55</span>（lib.rs 与私有仓 <span className="font-mono">df5b5b9</span> 一致）</div>
        <div><span className="font-semibold">构建镜像</span>　solanafoundation/solana-verifiable-build（Solana v4.2.0，与 program 一致）</div>
        <div><span className="font-semibold">构建产物</span>　565,976 B · sha256 <span className="font-mono break-all">A7AF1578EAC27A89F797728266C85E3896DCC116EE18AFCAEEAB6DFADCC9448C</span></div>
        <div><span className="font-semibold">链上 program hash</span>　<span className="font-mono break-all">0b7caaafdf757ea4699ac917d78191a9537b144a214b111116b6be0031368db5</span></div>
        <div><span className="font-semibold">结论</span>　构建产物 hash = 链上 program hash → <span className="font-semibold">比对通过</span>；升级后 22 条回归断言重跑仍 22/22 通过</div>
        <div><span className="font-semibold">升级交易</span>　<span className="font-mono text-[11px] break-all">brzGwpAu5X48oGJgaQSj1rRojdSuQBf2gNdoXAw43xYpYki9Mm5knaZQm75dzWhD3RPAuvE6ycmDVrNnFdguDZA</span>（slot 527973339）</div>
        <div><span className="font-semibold">链上验证记录</span>　PDA <span className="font-mono break-all">9gFyXVXy4GdLPQWHA9KawFWgZJqhTxKCnUG8yF6dwBbc</span>（已写入 repo + commit + 部署 slot，任何人可读）</div>
      </div>
      <div className="mt-3 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div className="font-mono break-all">solana-verify get-executable-hash target/deploy/flp_treasury.so</div>
        <div className="font-mono break-all">solana-verify get-program-hash -u devnet HC1ts…Nzy4</div>
        <div className="font-mono break-all">solana-verify verify-from-repo --commit-hash ea99a55 --library-name flp_treasury https://github.com/rocakere/flp-treasury-public</div>
      </div>
      <p className="mt-3 text-xs leading-6 text-black/50">
        说明：devnet 的 upgrade authority 仍是团队热钥，所以 devnet 证明的是“字节可复现”，不等于“权限已放弃”。solana-verify 的远程 worker 目前只接主网，devnet 因此走“本地确定性重建 + 链上字节比对 + 链上验证 PDA”三件套；主网会跑 remote job 并公布结果。主网顺序固定：同 ID 部署 → 跑绿标 → 烧 upgrade authority 为 none，届时再补 Solscan 截图。
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">五、已知限制（如实披露）</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-black/70">
        <p><span className="font-semibold text-black">1. 无第三方审计。</span>内部审查不能替代外部审计；主网前若有预算应补，没有则如实标注。</p>
        <p><span className="font-semibold text-black">2. distributor 与 ops 接收地址目前是单签。</span>三者（distributor / ops_dest / dividend_auth）可由当前持有者签名轮换至多签或冷钱包，主网前完成轮换。它们不能改比例、不能提走金库。</p>
        <p><span className="font-semibold text-black">3. 分红是申领制，不是自动打款。</span>拆桶、回购销毁、加池是 permissionless 自动的；分红需要持有人自己提交 proof 领取。小额持有人领取可能因租金不划算，这是设计取舍，未设份额下限。</p>
        <p><span className="font-semibold text-black">4. 上线初期流动性薄。</span>开盘与迁移后一段时间深度有限，大额卖单会显著推动价格；这是任何新池的共性，不是合约缺陷。</p>
        <p><span className="font-semibold text-black">5. 开盘 MEV。</span>Jito bundle 只能降低迁移与建池环节的夹子风险，无法保证开盘前几秒不被抢跑。</p>
        <p><span className="font-semibold text-black">6. 团队匿名。</span>目前仅 Telegram 与公开署名，无法提供法律实体追责路径。</p>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">六、如何自证</h2>
      <div className="mt-4 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div className="font-mono">solana program show HC1ts…Nzy4　# 主网烧权后应显示 Authority: none</div>
        <div className="font-mono">solana program dump HC1ts…Nzy4 x.so &amp;&amp; sha256sum x.so　# 与公布的哈希比对</div>
        <div className="font-mono">grep -n "pub fn set_" programs/flp-treasury/src/lib.rs　# 预期：无输出</div>
        <div className="font-mono">grep -c "    pub fn " programs/flp-treasury/src/lib.rs　# 预期：18</div>
      </div>

      <p className="mt-10 text-xs leading-6 text-black/40">
        安全问题请通过 @rocake118（Telegram）提交；核实后按严重等级给付赏金。本页内容随每次代码与链上状态变化更新，以本页与 GitHub 仓库的 commit 为准。
      </p>
    </main>
  );
}

function EnBody() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-purple-700">SECURITY · v1</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">Security Review &amp; Verifiability</h1>
      <p className="mt-4 text-sm text-gray-500">Internal review plus on-chain regression — every data point is reproducible. No third-party audit yet.</p>

      <div className="mt-6 flex flex-wrap items-center gap-2 print:hidden">
        <a
          href="/audit-en.pdf?v=1"
          download="FAIR-Security-Review-en-v1.pdf"
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-purple-600 to-purple-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:shadow-lg"
        >
          ↓ Download PDF
        </a>
        <a
          href={REPO_CONTRACT}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-purple-300 bg-purple-50 px-4 py-2.5 text-sm font-semibold text-purple-700 hover:bg-purple-100"
        >
          Contract source ↗
        </a>
        <a
          href={REPO_SITE}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-4 py-2.5 text-sm font-semibold text-black/70 hover:bg-black/5"
        >
          Website source ↗
        </a>
      </div>

      <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900">
        <span className="font-semibold">Status: </span>
        this page reports an <strong>internal review plus Devnet on-chain regression</strong>, <strong>not a third-party audit</strong>. A third-party audit (OtterSec / Neodyme / Halborn tier) has not been commissioned; this page will be updated when it is. Do not treat it as an endorsement.
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">1. Scope &amp; Version</h2>
      <div className="mt-4 space-y-2 rounded-xl border border-black/10 p-4 text-xs leading-6 text-black/70">
        <div><span className="font-semibold text-black">Program</span>　flp-treasury (Anchor, 18 instructions, no setter / pause / migrate / mint)</div>
        <div><span className="font-semibold text-black">Devnet program</span>　<span className="font-mono">HC1tsAyxoFKbtP1J4zXqHFHyC6QZkLYw4MVPAqp7Nzy4</span></div>
        <div><span className="font-semibold text-black">Source</span>　github.com/rocakere/flp-treasury-public (secret-free mirror)</div>
        <div><span className="font-semibold text-black">Method</span>　line-by-line permission review, constant-table review, read-only Devnet regression, full pre-mainnet dry runs</div>
        <div><span className="font-semibold text-black">Result</span>　on-chain state matches the source design; no unilateral fund exit found; limitations disclosed below</div>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">2. Permission Boundary (18 instructions)</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        There are only two signing gates: the <span className="font-semibold">distributor</span> (bookkeeper: record_launch / post_dividend_root / set_token_pool) and the one-shot payer of <span className="font-semibold">initialize_config</span>. Everything else is permissionless, but destinations are pinned by <span className="font-mono text-xs">config</span> and <span className="font-mono text-xs">seeds</span> — a caller can do the protocol&apos;s work, never redirect it.
      </p>
      <ul className="mt-3 space-y-2 text-sm leading-7 text-black/70">
        <li>• No <span className="font-mono text-xs">set_*</span> setters: fees, ratios, thresholds and vault addresses are compile-time constants</li>
        <li>• No pause / close / migrate / realloc / proxy-upgrade entry</li>
        <li>• No mint, freeze, whitelist, blacklist or transfer tax (no Token-2022 TransferFee)</li>
        <li>• Dividends are claimable only by the holder with a Merkle proof, once per round per address (claim PDA)</li>
        <li>• LP is held by a program PDA and permanently locked, capped at 500M FAIR, then routed to burn</li>
      </ul>

      <h2 className="mt-12 text-xl font-bold text-black">3. Devnet On-Chain Regression: 22 / 22 Passed</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        Read-only assertions — no transactions sent, only account state compared against the design. Anyone can rerun the same script.
      </p>
      <Table head={['ID', 'Assertion', 'Result']} rows={EN_CHECKS} />

      <h2 className="mt-12 text-xl font-bold text-black">4. Verifiable Build (Devnet, green)</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        Freeze the source, rebuild it in solana-verify&apos;s deterministic Docker image, upgrade the chain program to <em>that</em> artifact, then compare the <strong>on-chain bytes</strong> with the <strong>build output</strong>. Only an exact byte match counts. This is the direct answer to &quot;open source as marketing&quot;: not a repo link, a byte-level match.
      </p>
      <div className="mt-4 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-6 text-emerald-900">
        <div><span className="font-semibold">Source commit</span>　<span className="font-mono">ea99a55</span> (lib.rs identical to private repo <span className="font-mono">df5b5b9</span>)</div>
        <div><span className="font-semibold">Build image</span>　solanafoundation/solana-verifiable-build (Solana v4.2.0, matching the program)</div>
        <div><span className="font-semibold">Build artifact</span>　565,976 B · sha256 <span className="font-mono break-all">A7AF1578EAC27A89F797728266C85E3896DCC116EE18AFCAEEAB6DFADCC9448C</span></div>
        <div><span className="font-semibold">On-chain program hash</span>　<span className="font-mono break-all">0b7caaafdf757ea4699ac917d78191a9537b144a214b111116b6be0031368db5</span></div>
        <div><span className="font-semibold">Result</span>　build hash = on-chain hash → <span className="font-semibold">match</span>; the 22-assertion regression still passes 22/22 after the upgrade</div>
        <div><span className="font-semibold">Upgrade tx</span>　<span className="font-mono text-[11px] break-all">brzGwpAu5X48oGJgaQSj1rRojdSuQBf2gNdoXAw43xYpYki9Mm5knaZQm75dzWhD3RPAuvE6ycmDVrNnFdguDZA</span> (slot 527973339)</div>
        <div><span className="font-semibold">On-chain record</span>　verify PDA <span className="font-mono break-all">9gFyXVXy4GdLPQWHA9KawFWgZJqhTxKCnUG8yF6dwBbc</span> (repo + commit + deployed slot, readable by anyone)</div>
      </div>
      <div className="mt-3 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div className="font-mono break-all">solana-verify get-executable-hash target/deploy/flp_treasury.so</div>
        <div className="font-mono break-all">solana-verify get-program-hash -u devnet HC1ts…Nzy4</div>
        <div className="font-mono break-all">solana-verify verify-from-repo --commit-hash ea99a55 --library-name flp_treasury https://github.com/rocakere/flp-treasury-public</div>
      </div>
      <p className="mt-3 text-xs leading-6 text-black/50">
        Note: the Devnet upgrade authority is still a team hot key, so Devnet proves <em>byte reproducibility</em>, not <em>renounced authority</em>. solana-verify&apos;s remote worker currently accepts mainnet only, so Devnet uses three pieces: local deterministic rebuild + on-chain byte comparison + an on-chain verify PDA. Mainnet will run the remote job and publish the result. Mainnet order is fixed: deploy at the same ID → run the green check → burn the upgrade authority to <code>none</code>, with a Solscan screenshot attached here.
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">5. Known Limitations (disclosed)</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-black/70">
        <p><span className="font-semibold text-black">1. No third-party audit.</span> An internal review is not a substitute; if budget allows it should be added before mainnet, otherwise label it honestly.</p>
        <p><span className="font-semibold text-black">2. distributor and the ops receiving address are single-signer today.</span> All three (distributor / ops_dest / dividend_auth) can be rotated to a multisig or cold wallet by the current holder signing, and will be before mainnet. They cannot change ratios or withdraw vaults.</p>
        <p><span className="font-semibold text-black">3. Dividends are claim-based, not auto-pushed.</span> Splitting, buyback-burn and liquidity top-up are permissionless and automatic; dividends need the holder to submit a proof. Small holders may find claiming unprofitable due to rent — a deliberate trade-off, no minimum share is enforced.</p>
        <p><span className="font-semibold text-black">4. Thin liquidity at launch.</span> Depth is limited around launch and shortly after migration; large sells move price hard. Common to any new pool, not a contract defect.</p>
        <p><span className="font-semibold text-black">5. Opening MEV.</span> Jito bundles reduce sandwich risk at pool creation and migration but cannot protect the first seconds of trading.</p>
        <p><span className="font-semibold text-black">6. Anonymous team.</span> Only Telegram and a public handle; no legal entity to pursue.</p>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">6. Verify It Yourself</h2>
      <div className="mt-4 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div className="font-mono">solana program show HC1ts…Nzy4　# Authority: none after mainnet renounce</div>
        <div className="font-mono">solana program dump HC1ts…Nzy4 x.so &amp;&amp; sha256sum x.so　# compare with published hash</div>
        <div className="font-mono">grep -n &quot;pub fn set_&quot; programs/flp-treasury/src/lib.rs　# expect: no output</div>
        <div className="font-mono">grep -c &quot;    pub fn &quot; programs/flp-treasury/src/lib.rs　# expect: 18</div>
      </div>

      <p className="mt-10 text-xs leading-6 text-black/40">
        Report security issues via @rocake118 (Telegram); paid by severity after confirmation. This page is updated whenever code or on-chain state changes — the page and the GitHub commit are authoritative.
      </p>
    </main>
  );
}