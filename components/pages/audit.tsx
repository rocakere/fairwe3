import { REPO_CONTRACT, REPO_SITE } from '@/lib/repo';
import type { Lang } from '@/lib/i18n';

type Row = [string, string, string];

const ZH_CHECKS: Row[] = [
  ['A01', 'config PDA 存在且 owner = 程序', 'PASS'],
  ['A02', 'config.fair_mint = 母币 mint', 'PASS'],
  ['A03', 'config.cp_amm_program = canonical DAMM v2', 'PASS'],
  ['A04', 'config.fair_pool = 迁移目标池地址（迁移前该账户为空，毕业时才落池）', 'N/A'],
  ['A05', '母币曲线钉死，dbc_config 归 DBC 所有', 'PASS'],
  ['A06', 'config.distributor = 指定签名者', 'PASS'],
  ['A07', 'dev_vest_total = 创世供应量 5%（防呆）', 'PASS'],
  ['A08', 'sol_buffer 归 system（可系统转账）', 'PASS'],
  ['A09', 'liq_vault 归程序且 0 数据', 'PASS'],
  ['A10', 'dividend_vault 归程序', 'PASS'],
  ['A11', 'ops_vault 归程序', 'PASS'],
  ['A12', 'buyback_buffer 归 system', 'PASS'],
  ['A13', '子币唯一 DBC 模板已锁定', 'PASS'],
  ['A14', 'total_burned 计数器可读（当前 0：devnet 尚无销毁轮次）', 'N/A'],
  ['A15', 'supply + total_burned = 1e15（当前 0 销毁，等式成立）', 'PASS'],
  ['A16', 'mint / freeze 权限已放弃', 'PASS'],
  ['A17', 'dividend_auth 已建且非默认 authority', 'PASS'],
  ['A18', 'upgrade authority 可读（devnet = 部署者）', 'PASS'],
  ['A19', 'stats PDA 存在且归程序（launched 计数可读）', 'PASS'],
  ['A20', '分红 / 加池门槛已参数化且 > 0', 'PASS'],
  ['A21', '迁移后 LP Position NFT 归 Token-2022、余额 1（迁移前无 Position）', 'N/A'],
  ['A22', 'dbc_config 非默认（曲线已绑定）', 'PASS'],
];

const EN_CHECKS: Row[] = [
  ['A01', 'config PDA exists and is owned by the program', 'PASS'],
  ['A02', 'config.fair_mint equals the mother mint', 'PASS'],
  ['A03', 'config.cp_amm_program is canonical DAMM v2', 'PASS'],
  ['A04', 'config.fair_pool = migration target pool (account is empty until graduation)', 'N/A'],
  ['A05', 'mother curve pinned, dbc_config owned by DBC', 'PASS'],
  ['A06', 'config.distributor is the designated signer', 'PASS'],
  ['A07', 'dev_vest_total = 5% of genesis supply (sanity)', 'PASS'],
  ['A08', 'sol_buffer is system-owned (transferable)', 'PASS'],
  ['A09', 'liq_vault program-owned with 0 data', 'PASS'],
  ['A10', 'dividend_vault program-owned', 'PASS'],
  ['A11', 'ops_vault program-owned', 'PASS'],
  ['A12', 'buyback_buffer system-owned', 'PASS'],
  ['A13', 'canonical launch DBC template pinned', 'PASS'],
  ['A14', 'total_burned counter readable (currently 0: no burn round on devnet yet)', 'N/A'],
  ['A15', 'supply + total_burned = 1e15 (holds with zero burns so far)', 'PASS'],
  ['A16', 'mint / freeze authorities revoked', 'PASS'],
  ['A17', 'dividend_auth exists with non-default authority', 'PASS'],
  ['A18', 'upgrade authority readable (devnet = deployer)', 'PASS'],
  ['A19', 'stats PDA exists and is program-owned (launch counter readable)', 'PASS'],
  ['A20', 'dividend / liquidity thresholds parameterised and > 0', 'PASS'],
  ['A21', 'post-migration LP Position NFT is Token-2022 with amount 1 (none exists pre-migration)', 'N/A'],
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
      <p className="mt-4 text-sm text-gray-500">内部审查 + 链上回归，全部证据可复现。第三方审计尚未签约。</p>

      <div className="mt-6 flex flex-wrap items-center gap-2 print:hidden">
        <a
          href="/audit.pdf?v=2"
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
        <div><span className="font-semibold text-black">程序</span>　flp-treasury（Anchor，25 条指令，无 pause / 迁移 / 增发）</div>
        <div><span className="font-semibold text-black">Devnet Program</span>　<span className="font-mono">481b8pBnm5wf3Zsku11LFW7SeSw5dnigE5oFYjMv69PY</span>（五号世界，2026-12-07 重建）</div>
        <div><span className="font-semibold text-black">〔历史〕四号 Program</span>　<span className="font-mono line-through">9CV11MupjwxtFfgm5tF47XR85eBRoceBSJvTFSeXEy5j</span>（2026-12-07 已 close 并回收租金，勿再交互）</div>
        <div><span className="font-semibold text-black">DAMM 迁移 config</span>　<span className="font-mono">initialize_config</span> 一次性写入 <span className="font-mono">Config.dammMigrationConfig</span>，无 setter；主网与 devnet 各写自己的地址，字节码同一份</div>
        <div><span className="font-semibold text-black">源码仓</span>　github.com/rocakere/flp-treasury-public（去密钥镜像）</div>
        <div><span className="font-semibold text-black">审查方式</span>　源码逐条权限核对 + 常量表核对 + Devnet 只读回归 + 主网前全流程实跑</div>
        <div><span className="font-semibold text-black">结论</span>　链上状态与源码设计一致；没有绕过签名门槛的资金出口，可变面仅限“两个阈值 + 三个收款地址轮换 + 一次性 pin”</div>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">二、权限边界（25 条指令）</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        <span className="font-semibold">不可变的是经济规则：</span>40/30/20/10 拆桶、子币 85/10/5、dev 预留 180 天 cliff + 10×30 天线性释放、LP 永久锁、无增发 / 冻结 / 转账税——全部是编译期常量，链上没有任何入口能改。
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        <span className="font-semibold">可变面只有三类，且都必须本人签名：</span>
      </p>
      <ul className="mt-3 space-y-2 text-sm leading-7 text-black/70">
        <li>• <span className="font-semibold">两个触发阈值</span>（分红门槛、加池门槛）：只能由 <span className="font-mono text-xs">distributor</span> 调用，且必须 &gt; 0。这是运营弹性，不是隐藏开关——比例与去向改不了。</li>
        <li>• <span className="font-semibold">三个收款地址</span>（<span className="font-mono text-xs">ops_dest</span> / <span className="font-mono text-xs">distributor</span> / <span className="font-mono text-xs">dividend_auth</span>）：只能由<span className="font-semibold">现任持有者</span>签名轮换。其中运营地址（<span className="font-mono text-xs">ops_dest</span>）由 <span className="font-semibold">2/3 多签</span>（Squads v4）持有，支出须 3 个签名人中 2 人同意；<span className="font-mono text-xs">distributor</span> 是 keeper 单签热钥（自动加池要它实时签名）；<span className="font-mono text-xs">dividend_auth</span> 可放冷钱包或多签。</li>
        <li>• <span className="font-semibold">每币／母币一次性 pin</span>（子币曲线、子币迁移池、母币曲线、费路）：由 <span className="font-mono text-xs">distributor</span> 或该币 creator 写一次，二次调用直接失败。其中曲线与迁移池另有两条无签名孪生 <span className="font-mono text-xs">bind_token_curve</span> / <span className="font-mono text-xs">bind_token_pool</span>，只在调用者没有 distributor 钥匙时，从 DBC／DAMM 账户本身重新推导同样的事实再写同一定位，写不了别的东西。</li>
      </ul>
      <p className="mt-3 text-sm leading-7 text-black/70">
        其余指令是“替协议干活”，分两类。一类由 <span className="font-mono text-md">distributor</span> 签名：<span className="font-mono text-xs">record_launch</span>（发射计数）、<span className="font-mono text-xs">auto_add_liquidity</span>（加池）。另一类 permissionless：拆桶、回购销毁、领曲线费／池费、分红申领、dev 分期释放、ops 提取。这些动作的收款地址、池地址、曲线地址全部由 <span className="font-mono text-xs">config</span> 与 <span className="font-mono text-xs">seeds</span> 钉死，调用者只能执行，不能改去向；分红只能凭 merkle proof 由持有人领，每轮每地址一次。分红开轮本身（<span className="font-mono text-xs">post_dividend_root</span>）须由 <span className="font-mono text-xs">dividend_auth</span> 签名，不是无门槛动作。
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">三、Devnet 链上回归：19 / 22 通过，3 条迁移前不适用</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        只读断言，不发送任何交易，直接读链上账户核对设计。2026-12-08 复跑（脚本 <span className="font-mono text-xs">scripts/audit-22-devnet.mjs</span>，证据 <span className="font-mono text-xs">evidence/audit-22-2026-12-08/run.json</span>）：母币尚未迁移到 DAMM，故 A04（迁移目标池账户）、A14（销毁计数已有值）、A21（锁仓 Position NFT）三条按事实标为不适用；其余 19 条今日读数为 PASS。
      </p>
      <Table head={['编号', '断言', '结果']} rows={ZH_CHECKS} />

      <h2 className="mt-12 text-xl font-bold text-black">四、可验证构建（Devnet 绿标）</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        冻结算源后用 solana-verify 的确定性 Docker 镜像重建，再把重建产物升级上链，最后比对<strong>链上字节</strong>与<strong>构建产物</strong>的哈希——两者一致才算绿标。这一条专门用来排除“开源只是营销”的质疑：不是挂个仓库，而是字节级对上。
      </p>
      <div className="mt-4 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-6 text-emerald-900">
        <div><span className="font-semibold">源码 commit</span>　<span className="font-mono">66eff0d</span>（五号世界同 ID 升级：租金下限改为每次读 Rent sysvar，删掉两处过期写死常量 890,880 / 2,039,280；其余逻辑与 79b4ba6 一致）</div>
        <div><span className="font-semibold">构建镜像</span>　solanafoundation/solana-verifiable-build（Solana v4.2.0，SBPF v3；devnet agave 4.4.2 已禁 SBPF v0 部署）</div>
        <div><span className="font-semibold">构建产物</span>　542,248 B · sha256 <span className="font-mono break-all">232b6c2a80bd32cf5accff5691f3623075fdd357457598af676e221878cc9094</span></div>
        <div><span className="font-semibold">链上 program hash</span>　<span className="font-mono break-all">417cc63cf130cc1ce3d79063497642bda5cbdc9f394277ee8b1adaeff24b9afc</span></div>
        <div><span className="font-semibold">结论</span>　构建产物 hash = 链上 program hash → <span className="font-semibold">比对通过</span>；本轮把 66eff0d 的源码在 4.2.0 镜像里整仓重建，重建出的 hash 与链上字节一致。升级本身是五号世界同 ID 替换字节（program id / config / stats / 各金库 / DBC 与 DAMM config 全未变），升级后四条领费路径、分账与本地验证器四段回归在同一份 Docker 字节上重跑全绿</div>
        <div><span className="font-semibold">部署交易</span>　<span className="font-mono text-[11px] break-all">5MQrg41Q5xAYoNTJ5mo3AkFYkAbKvnkLV9Q39jDa8LtxxHLB76AF3e2ML6LVznakUR1wuhdqFb5xjWWswAKeodzB</span>（slot 530381576，五号世界首次部署）</div>
        <div><span className="font-semibold">升级交易</span>　<span className="font-mono text-[11px] break-all">2i28pLpE5g8oZftCyX7bSZqSNWoQyi8XUrFEwwzPrCVctdrWoJp9LAazjvrGvvbrrpxjVCNMyw2vP8p61X55y4MN</span>（slot 530500968，同 ID 升级到上表这份字节）</div>
        <div><span className="font-semibold">链上验证记录</span>　PDA <span className="font-mono break-all">3XmTi8ve3GS6TC1GCSLNNUDQ6DVhM24m1hQ7PmAt2PKU</span>（写入 repo + commit 66eff0d + 部署 slot 530500968 + <span className="font-mono">--library-name flp_treasury</span>；记录里未存 arch 参数，链上字节本身是 SBPF v3。本轮更新 tx <span className="font-mono text-[11px] break-all">5pUDyw9w5eci85ou8fGrJZEsEwgwis6A8XUET5FoAXpwzDhZ4zB6gJa41mEmKJ35GmYSt8pk1fQyYpMokiJ8BdMC</span>）</div>
      </div>
      <div className="mt-3 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div className="font-mono break-all">solana-verify get-executable-hash target/deploy/flp_treasury.so</div>
        <div className="font-mono break-all">solana-verify get-program-hash -u devnet 481b8pBn…M69PY</div>
        <div className="font-mono break-all">solana-verify verify-from-repo --arch v3 --commit-hash 66eff0d --library-name flp_treasury --program-id 481b8pBn…M69PY https://github.com/rocakere/flp-treasury-public</div>
      </div>
      <p className="mt-3 text-xs leading-6 text-black/50">
        说明：devnet 的 upgrade authority 仍是团队热钥，所以 devnet 证明的是“字节可复现”，不等于“权限已放弃”。solana-verify 的远程 worker 目前只接主网，devnet 因此走“本地确定性重建 + 链上字节比对 + 链上验证 PDA”三件套；主网会跑 remote job 并公布结果。主网顺序固定：同 ID 部署 → 跑绿标 → 烧 upgrade authority 为 none，届时再补 Solscan 截图。
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">五、已知限制（如实披露）</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-black/70">
        <p><span className="font-semibold text-black">1. 无第三方审计。</span>内部审查不能替代外部审计；主网前若有预算应补，没有则如实标注。</p>
        <p><span className="font-semibold text-black">2. 运营地址是多签，distributor 是 keeper 热钥。</span>运营收款地址（<span className="font-mono text-xs">ops_dest</span>）由 2/3 多签（Squads v4）持有，支出需 3 个签名人中 2 人同意；任何人可把 <span className="font-mono text-xs">ops_vault</span> 余额推到该地址，去向由 <span className="font-mono text-xs">config</span> 钉死、调用者改不了。<span className="font-mono text-xs">distributor</span> 必须保持为 keeper 单签热钥——自动加池与发币登记（record_launch）都要它实时签名，换成多签会让自动化停摆，其风险面见第 7 条。<span className="font-mono text-xs">dividend_auth</span> 为独立签名权，可放冷钱包或多签。三者都只能由现任持有者自签轮换，都不能改比例、不能提走金库。Devnet 测试环境三者目前仍是测试热钥，主网按上述设定写入。</p>
        <p><span className="font-semibold text-black">3. 分红是申领制，不是自动打款。</span>拆桶、回购销毁、加池是 permissionless 自动的；分红需要持有人自己提交 proof 领取。小额持有人领取可能因租金不划算，这是设计取舍，未设份额下限。</p>
        <p><span className="font-semibold text-black">4. 上线初期流动性薄。</span>开盘与迁移后一段时间深度有限，大额卖单会显著推动价格；这是任何新池的共性，不是合约缺陷。</p>
        <p><span className="font-semibold text-black">5. 开盘 MEV。</span>迁移与建池在同一笔交易内原子完成，不存在笔内夹子；但跨交易 MEV（抢跑/尾随）客观存在，开盘前几秒无法保证不被抢跑。</p>
        <p><span className="font-semibold text-black">6. 团队匿名。</span>目前仅 Telegram 与公开署名，无法提供法律实体追责路径。</p>
        <p><span className="font-semibold text-black">7. 两个触发阈值可调。</span>分红门槛与加池门槛由 <span className="font-mono text-xs">distributor</span> 调整（当前 20 SOL，代码只要求 &gt; 0）。意味着分红轮次的时间表可被推迟；比例、金库去向与总额度不受影响。<span className="font-mono text-xs">distributor</span> 是 keeper 热钥（自动加池必须实时签名），因此这一条就是热钥风险面：热钥一旦泄露，攻击者只能调这两个阈值，不能改比例、不能提走金库。</p>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">六、如何自证</h2>
      <div className="mt-4 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div className="font-mono">solana program show 481b8pB…M69PY　# 主网烧权后应显示 Authority: none</div>
        <div className="font-mono">solana-verify get-program-hash -u devnet 481b8pBn…M69PY　# 应为 417cc63c…</div>
        <div className="font-mono">grep -c &quot;    pub fn &quot; programs/flp-treasury/src/lib.rs　# 预期：25</div>
        <div className="font-mono">grep -n &quot;require_keys_eq!(&quot; programs/flp-treasury/src/lib.rs　# 每个 set_* 都由 require_keys_eq! 卡签名</div>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">七、带外锚（数据链锚定 manifest）</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-black/70">
        <p>
          官网与 DNS 都可能被劫持，但这份直传 Arweave L1 落块的 manifest 不可篡改。签名前请把钱包弹窗里的程序 ID 与 manifest 中的
          <span className="font-mono"> program_id </span>核对；不一致就停止签名。
        </p>
        <div className="space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
          <div>
            锚定地址（主网关）：
            <a className="break-all font-mono text-purple-700 underline" href="https://arweave.net/d6BwyEznwP_XQrY4_n7Nca5K7-nlDDn_S5jpkqEWXTI" target="_blank" rel="noopener noreferrer">
              https://arweave.net/d6BwyEznwP_XQrY4_n7Nca5K7-nlDDn_S5jpkqEWXTI
            </a>
          </div>
          <div>manifest sha256：<span className="break-all font-mono">5d9322d37676ba166d88144400e67c3e767ea1ab768dbfe2ef1cf94aa911f476</span></div>
          <div>当前锚定网络：devnet（含 program / mint / config / stats / 构建哈希 / commit / verify PDA / 升级交易）。主网 manifest 在主网发射时以同一脚本重新发布，本页同步更新。</div>
        </div>
        <p>
          另有代码层防线：页面每次加载都由 PROGRAM_ID 现场推导 config/stats PDA，与配置值及链上 owner 比对；任何不一致会全站红条并停止一切签名交互。
          该防线能自曝单个地址被篡改；PROGRAM_ID 被整体替换的情形由本带外锚兜底。
        </p>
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
          href="/audit-en.pdf?v=2"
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
        <div><span className="font-semibold text-black">Program</span>　flp-treasury (Anchor, 25 instructions, no pause / migrate / mint)</div>
        <div><span className="font-semibold text-black">Devnet program</span>　<span className="font-mono">481b8pBnm5wf3Zsku11LFW7SeSw5dnigE5oFYjMv69PY</span> (world 5, rebuilt 2026-12-07)</div>
        <div><span className="font-semibold text-black">[historic] world 4 program</span>　<span className="font-mono line-through">9CV11MupjwxtFfgm5tF47XR85eBRoceBSJvTFSeXEy5j</span> (closed 2026-12-07, rent reclaimed — do not use)</div>
        <div><span className="font-semibold text-black">DAMM migration config</span>　written once by <span className="font-mono">initialize_config</span> into <span className="font-mono">Config.dammMigrationConfig</span>, no setter; each network writes its own address against identical bytecode</div>
        <div><span className="font-semibold text-black">Source</span>　github.com/rocakere/flp-treasury-public (secret-free mirror)</div>
        <div><span className="font-semibold text-black">Method</span>　line-by-line permission review, constant-table review, read-only Devnet regression, full pre-mainnet dry runs</div>
        <div><span className="font-semibold text-black">Result</span>　on-chain state matches the source design; no fund exit bypasses a signature gate; the mutable surface is limited to two thresholds, address rotation and one-shot pins</div>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">2. Permission Boundary (25 instructions)</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        <span className="font-semibold">What is immutable is the economics:</span> 40/30/20/10 split, sub-token 85/10/5, the dev reserve (180-day cliff + 10×30-day tranches), permanent LP lock, no mint / freeze / transfer tax — all compile-time constants with no on-chain entry point to change them.
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        <span className="font-semibold">Only three mutable surfaces exist, each requiring the holder&apos;s own signature:</span>
      </p>
      <ul className="mt-3 space-y-2 text-sm leading-7 text-black/70">
        <li>• <span className="font-semibold">Two trigger thresholds</span> (dividend round, liquidity top-up): callable only by <span className="font-mono text-xs">distributor</span>, must be &gt; 0. Operational flexibility, not a hidden switch — ratios and destinations cannot change.</li>
        <li>• <span className="font-semibold">Three receiving addresses</span> (<span className="font-mono text-xs">ops_dest</span> / <span className="font-mono text-xs">distributor</span> / <span className="font-mono text-xs">dividend_auth</span>): rotatable only by the <span className="font-semibold">current holder</span>. The operations address (<span className="font-mono text-xs">ops_dest</span>) is held by a <span className="font-semibold">2-of-3 multisig</span> (Squads v4) — spending needs 2 of the 3 signers; <span className="font-mono text-xs">distributor</span> is the keeper&apos;s single-signer hot key (auto top-up needs it live); <span className="font-mono text-xs">dividend_auth</span> can be a cold wallet or multisig.</li>
        <li>• <span className="font-semibold">One-shot pins</span> (sub-token curve, sub-token migrated pool, mother-coin curve, fee route): written once by <span className="font-mono text-xs">distributor</span> or that token&apos;s creator; a second call fails. The curve and pool pins also have two signature-free twins, <span className="font-mono text-xs">bind_token_curve</span> / <span className="font-mono text-xs">bind_token_pool</span>, which only re-derive the same facts from the DBC / DAMM accounts when the caller holds no distributor key — they write the same single slot and nothing else.</li>
      </ul>
      <p className="mt-3 text-sm leading-7 text-black/70">
        Everything else does the protocol&apos;s work, in two classes. Distributor-signed: <span className="font-mono text-xs">record_launch</span> (launch counter) and <span className="font-mono text-xs">auto_add_liquidity</span> (top-up). Dividend authority is initialised atomically with config. Permissionless: fee splitting, buyback-burn, curve/pool fee claims, dividend claims, dev tranche release, ops withdrawal. Every destination is pinned by <span className="font-mono text-xs">config</span> and <span className="font-mono text-xs">seeds</span> — a caller can execute, never redirect. Dividends are Merkle-proof claims, once per round per address, and opening a round (<span className="font-mono text-xs">post_dividend_root</span>) still requires <span className="font-mono text-xs">dividend_auth</span> to sign.
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">3. Devnet On-Chain Regression: 19 / 22 passed, 3 not applicable pre-migration</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        Read-only assertions — no transactions sent, only account state compared against the design. Rerun on 2026-12-08 (<span className="font-mono text-xs">scripts/audit-22-devnet.mjs</span>, evidence <span className="font-mono text-xs">evidence/audit-22-2026-12-08/run.json</span>): the mother coin has not graduated to DAMM yet, so A04 (migration target pool account), A14 (a non-zero burn counter) and A21 (the locked LP position NFT) are marked not applicable; the other 19 read PASS today.
      </p>
      <Table head={['ID', 'Assertion', 'Result']} rows={EN_CHECKS} />

      <h2 className="mt-12 text-xl font-bold text-black">4. Verifiable Build (Devnet, green)</h2>
      <p className="mt-3 text-sm leading-7 text-black/70">
        Freeze the source, rebuild it in solana-verify&apos;s deterministic Docker image, upgrade the chain program to <em>that</em> artifact, then compare the <strong>on-chain bytes</strong> with the <strong>build output</strong>. Only an exact byte match counts. This is the direct answer to &quot;open source as marketing&quot;: not a repo link, a byte-level match.
      </p>
      <div className="mt-4 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-6 text-emerald-900">
        <div><span className="font-semibold">Source commit</span>　<span className="font-mono">66eff0d</span> (world 5, same-ID upgrade: rent floors now read live from the Rent sysvar, the two stale constants 890,880 / 2,039,280 are gone; everything else matches 79b4ba6)</div>
        <div><span className="font-semibold">Build image</span>　solanafoundation/solana-verifiable-build (Solana v4.2.0, SBPF v3; devnet agave 4.4.2 rejects SBPF v0 deployments)</div>
        <div><span className="font-semibold">Build artifact</span>　542,248 B · sha256 <span className="font-mono break-all">232b6c2a80bd32cf5accff5691f3623075fdd357457598af676e221878cc9094</span></div>
        <div><span className="font-semibold">On-chain program hash</span>　<span className="font-mono break-all">417cc63cf130cc1ce3d79063497642bda5cbdc9f394277ee8b1adaeff24b9afc</span></div>
        <div><span className="font-semibold">Result</span>　build hash = on-chain hash → <span className="font-semibold">match</span>; the full 66eff0d repo was rebuilt in the 4.2.0 image this round and reproduced exactly the deployed bytecode. The upgrade replaced bytes at the same program ID (program id / config / stats / all vaults / DBC and DAMM configs unchanged); all four fee paths, the split legs and the four local-validator regression segments were re-run green on the same Docker bytecode</div>
        <div><span className="font-semibold">Deploy tx</span>　<span className="font-mono text-[11px] break-all">5MQrg41Q5xAYoNTJ5mo3AkFYkAbKvnkLV9Q39jDa8LtxxHLB76AF3e2ML6LVznakUR1wuhdqFb5xjWWswAKeodzB</span> (slot 530381576, world-5 first deploy)</div>
        <div><span className="font-semibold">Upgrade tx</span>　<span className="font-mono text-[11px] break-all">2i28pLpE5g8oZftCyX7bSZqSNWoQyi8XUrFEwwzPrCVctdrWoJp9LAazjvrGvvbrrpxjVCNMyw2vP8p61X55y4MN</span> (slot 530500968, same-ID upgrade to the bytes above)</div>
        <div><span className="font-semibold">On-chain record</span>　verify PDA <span className="font-mono break-all">3XmTi8ve3GS6TC1GCSLNNUDQ6DVhM24m1hQ7PmAt2PKU</span> (repo + commit 66eff0d + deployed slot 530500968 + <span className="font-mono">--library-name flp_treasury</span>; the arch flag is not stored in this record — the bytes themselves are SBPF v3; refreshed by tx <span className="font-mono text-[11px] break-all">5pUDyw9w5eci85ou8fGrJZEsEwgwis6A8XUET5FoAXpwzDhZ4zB6gJa41mEmKJ35GmYSt8pk1fQyYpMokiJ8BdMC</span>)</div>
      </div>
      <div className="mt-3 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div className="font-mono break-all">solana-verify get-executable-hash target/deploy/flp_treasury.so</div>
        <div className="font-mono break-all">solana-verify get-program-hash -u devnet 481b8pBn…M69PY</div>
        <div className="font-mono break-all">solana-verify verify-from-repo --arch v3 --commit-hash 66eff0d --library-name flp_treasury --program-id 481b8pBn…M69PY https://github.com/rocakere/flp-treasury-public</div>
      </div>
      <p className="mt-3 text-xs leading-6 text-black/50">
        Note: the Devnet upgrade authority is still a team hot key, so Devnet proves <em>byte reproducibility</em>, not <em>renounced authority</em>. solana-verify&apos;s remote worker currently accepts mainnet only, so Devnet uses three pieces: local deterministic rebuild + on-chain byte comparison + an on-chain verify PDA. Mainnet will run the remote job and publish the result. Mainnet order is fixed: deploy at the same ID → run the green check → burn the upgrade authority to <code>none</code>, with a Solscan screenshot attached here.
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">5. Known Limitations (disclosed)</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-black/70">
        <p><span className="font-semibold text-black">1. No third-party audit.</span> An internal review is not a substitute; if budget allows it should be added before mainnet, otherwise label it honestly.</p>
        <p><span className="font-semibold text-black">2. The operations address is a multisig; distributor is the keeper&apos;s hot key.</span> The operations receiving address (<span className="font-mono text-xs">ops_dest</span>) is held by a 2-of-3 multisig (Squads v4): spending needs 2 of the 3 signers, while anyone may push the <span className="font-mono text-xs">ops_vault</span> balance to it — the destination is pinned in <span className="font-mono text-xs">config</span> and cannot be redirected by the caller. <span className="font-mono text-xs">distributor</span> must stay a single-signer keeper hot key: auto liquidity top-up and launch recording (record_launch) need it to sign live, so a multisig there would stall automation (its risk surface is item 7). <span className="font-mono text-xs">dividend_auth</span> is an independent signing authority and can be a cold wallet or multisig. All three rotate only by the current holder signing; none can change ratios or withdraw vaults. On Devnet all three are still test hot keys today; mainnet writes them per the above.</p>
        <p><span className="font-semibold text-black">3. Dividends are claim-based, not auto-pushed.</span> Splitting, buyback-burn and liquidity top-up are permissionless and automatic; dividends need the holder to submit a proof. Small holders may find claiming unprofitable due to rent — a deliberate trade-off, no minimum share is enforced.</p>
        <p><span className="font-semibold text-black">4. Thin liquidity at launch.</span> Depth is limited around launch and shortly after migration; large sells move price hard. Common to any new pool, not a contract defect.</p>
        <p><span className="font-semibold text-black">5. Opening MEV.</span> Migration and pool creation complete atomically inside one transaction, so no in-transaction sandwich exists; cross-transaction MEV (front-running / back-running) objectively remains, and the first seconds of trading cannot be guaranteed free of front-runs.</p>
        <p><span className="font-semibold text-black">6. Anonymous team.</span> Only Telegram and a public handle; no legal entity to pursue.</p>
        <p><span className="font-semibold text-black">7. Two thresholds are adjustable.</span> The dividend and top-up thresholds are set by the distributor (currently 20 SOL; code only requires &gt; 0). That means the dividend-round timetable can be delayed; ratios, vault destinations and aggregate caps are unaffected. Since the distributor is the keeper&apos;s hot key (auto top-up must sign live), this is exactly the hot-key risk surface: a leaked key could only move these two thresholds — it cannot change ratios or withdraw vaults.</p>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">6. Verify It Yourself</h2>
      <div className="mt-4 space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
        <div className="font-mono">solana program show 481b8pB…M69PY　# Authority: none after mainnet renounce</div>
        <div className="font-mono">solana-verify get-program-hash -u devnet 481b8pBn…M69PY　# expect 417cc63c…</div>
        <div className="font-mono">grep -c &quot;    pub fn &quot; programs/flp-treasury/src/lib.rs　# expect 25</div>
        <div className="font-mono">grep -n &quot;require_keys_eq!(&quot; programs/flp-treasury/src/lib.rs　# every set_* is signature-gated</div>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">7. Out-of-Band Anchor (data-chain anchored manifest)</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-black/70">
        <p>
          The website and DNS can both be hijacked; this manifest, pinned directly to Arweave L1, cannot be altered. Before signing, compare the program ID in your wallet popup with
          <span className="font-mono"> program_id </span>in the manifest; stop if they differ.
        </p>
        <div className="space-y-2 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-xs leading-6 text-black/70">
          <div>
            Anchor URL (primary gateway):{' '}
            <a className="break-all font-mono text-purple-700 underline" href="https://arweave.net/d6BwyEznwP_XQrY4_n7Nca5K7-nlDDn_S5jpkqEWXTI" target="_blank" rel="noopener noreferrer">
              https://arweave.net/d6BwyEznwP_XQrY4_n7Nca5K7-nlDDn_S5jpkqEWXTI
            </a>
          </div>
          <div>manifest sha256: <span className="break-all font-mono">5d9322d37676ba166d88144400e67c3e767ea1ab768dbfe2ef1cf94aa911f476</span></div>
          <div>Anchored network today: devnet (program / mint / config / stats / build hash / commit / verify PDA / upgrade tx). The mainnet manifest is republished with the same script at mainnet launch; this page updates accordingly.</div>
        </div>
        <p>
          A code-layer guard runs on every page load: config/stats PDAs are derived on the fly from PROGRAM_ID and compared against the configured values and the on-chain owner; any mismatch shows a site-wide red banner and disables all signing.
          It self-exposes single-address tampering; wholesale PROGRAM_ID replacement is covered by this out-of-band anchor.
        </p>
      </div>

      <p className="mt-10 text-xs leading-6 text-black/40">
        Report security issues via @rocake118 (Telegram); paid by severity after confirmation. This page is updated whenever code or on-chain state changes — the page and the GitHub commit are authoritative.
      </p>
    </main>
  );
}
