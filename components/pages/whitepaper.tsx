import type { Lang } from '@/lib/i18n';
import { REPO_CONTRACT, REPO_SITE } from '@/lib/repo';

export default function WhitepaperPage({ lang }: { lang: Lang }) {
  return lang === 'en' ? <EnBody /> : <ZhBody />;
}

function ZhBody() {
  const alloc = [
    { k: '销毁池 Burn Pool', v: '40%', d: '按周期批量打入官方销毁地址，总量持续通缩' },
    { k: '持币者分红池 Holders Dividend', v: '30%', d: '累计到 20 SOL 可发起一轮，按 FAIR 持仓占比生成 Merkle 申领表，持币者官网自领；单次金额取决于当期税收规模' },
    { k: '流动性回购与加深 Liquidity', v: '20%', d: '回购代币注入交易池，提升深度、降低滑点' },
    { k: '运营与开发 Operations', v: '10%', d: '合约维护、前端托管、审计与后续开发' },
  ];

  const rows = [
    ['代币名称', 'FAIR'],
    ['代币符号', 'FAIR'],
    ['总供应量', '1,000,000,000 FAIR（总量固定、不可调；权限锁死、不可增发，随销毁逐步通缩）'],
    ['曲线阶段成交费', '1.5%，在曲线成交时以 SOL 一侧结算（FAIR 母币与发射的新币一致；钱包互转免费）'],
    ['迁移后池成交费', '0.5%（OnlyB，仅 SOL 侧，不叠加；单程 0.5%，往返约 1%）'],
    ['FAIR 母币费用分配', '销毁 40% / 分红 30% / 加池 20% / 运营 10%'],
    ['发射新币费用分配', '创作者 85% / 以 SOL 买 FAIR 并销毁 10% / 以 SOL 结算进 FAIR 加池金库 5%'],
    ['曲线手续费抽成', '1.5% 中协议固定抽 20%（0.3%），其余 80%（1.2%）归项目方，不叠加'],
    ['迁移后池费抽成', '0.5% 中协议固定抽 20%（0.1%），其余 80%（0.4%）归协议永久锁定 LP'],
    ['分红触发', '分红金库累计 20 SOL 即可发起一轮、单轮上限 200 SOL，与时间周期无关；快照后持币者自行申领，单次金额取决于当期交易量与税收规模'],
    ['发币手续费', '0.01 SOL，发币时从发币人直接转进运营金库（编译期常量，无修改入口）；建池、铸造、账户租金另计，租金锁在账户里不归平台'],
    ['开发者预留', '仅 FAIR 母币：固定 5%（50,000,000 枚），创世即写入 dev_vault 名下，迁移绑池时一次性到账；释放时钟从绑池那一刻起算，180 天 cliff 后每 30 天释放 10%，第 480 天（约 16 个月）释放完毕；平台后续发射的新币无任何预留'],
    ['发行方式', '链上曲线首发：FAIR 母币总量 10 亿枚，5%（5,000 万枚）创世即锁定、迁移时到账，剩余 9.5 亿枚与预留合计按总量 65% 曲线 / 30% 迁移池 / 5% 预留切分（曲线可售 6.5 亿、迁移池 3 亿、预留 5,000 万）；平台后续新币复用同一套曲线与税权拆分，各自独立 mint；母币与子币均无深度储备、无预售、无私募、无白名单'],
  ];

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-purple-700">WHITEPAPER · v3.3</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
        <span className="block sm:inline">Fairbackers</span>
        <span className="block sm:ml-2 sm:inline">白皮书</span>
      </h1>
      <p className="mt-4 text-sm text-gray-500">
        Solana 上的公平发射协议 · 设计说明 v3.3（主网发行后修订，2026-12-26）
      </p>
      <div className="mt-6 print:hidden">
        <a
          href="/whitepaper.pdf?v=3.3"
          download="FAIR-Whitepaper-zh-v3.3.pdf"
          className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-purple-600 to-purple-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-purple-500/25 active:translate-y-0 active:scale-[0.98]"
        >
          ↓ 下载 PDF 版本
          <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wide">v3.3 最新</span>
        </a>
        <a
          href={REPO_CONTRACT}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-3 inline-flex items-center gap-2 rounded-full border border-purple-300 bg-purple-50 px-4 py-2.5 text-sm font-semibold text-purple-700 hover:bg-purple-100"
        >
          合约源码 ↗
        </a>
        <a
          href={REPO_SITE}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-3 inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-4 py-2.5 text-sm font-semibold text-black/70 hover:bg-black/5"
        >
          官网源码 ↗
        </a>
      </div>

      <div className="mt-6 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs leading-6 text-emerald-900">
        <span className="font-semibold">发行状态（2026-12-26 更新）：</span>
        FAIR 母币已于 2026-12-25 在 Solana 主网正式发行，mint <span className="font-mono text-[11px] break-all">65Gfc7sUzok8d9CLaYBB7s1zEULbWrVQqRUzzxRRfair</span>（Token-2022，总量 10 亿枚，mint 与 freeze 权限发行时即置空），曲线池 <span className="font-mono text-[11px] break-all">HvpLHmeGTAx5LCG1C1HSMozz5PYzaQ7WfoTQ5jSwY8dw</span>（DBC）。截至本日曲线累计约 28.72 SOL，为 400 SOL 毕业门槛的 7.2%，尚未迁移建池；子币发行已开放，链上 <span className="font-mono text-[11px]">config.token_count = 3</span>（母币 + 2 枚子币）。本文凡写「发射时」「上线后」的表述，均指 2026-12-25 这次主网发行；3.4 节的标准参数已按主网执行结果逐项核对。
      </div>

      <div className="wp-card anim-fade-up mt-8 p-6 text-sm leading-7 text-gray-600">
        <span className="font-semibold text-gray-900">摘要　</span>
        Fairbackers 是部署在 Solana 上的发币协议。它要做的事只有一件：把&quot;公平发射&quot;从营销词变成由合约强制执行的规则集合。任何人用同一套模板发币，税收到销毁到分红的路径全部写死在链上，发币方在发射后无法修改税率、无法增发、无法抽走流动性。任何人拿到合约地址，都能自己核对规则，无需相信官网的说法。
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">一、这个协议解决什么</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-black/70">
        <p>Solana 上每天产生大量新代币，绝大多数死在四个地方。</p>
        <p><span className="font-semibold text-black">开盘被抢跑。</span>流动性刚注入，MEV 机器人用更高的小费把买单插到前面，普通人成交在最高点。</p>
        <p><span className="font-semibold text-black">发币方留后门。</span>mint 权限没放弃，随时能增发砸盘；update 权限没放弃，随时能把税率改到 99%。</p>
        <p><span className="font-semibold text-black">热度过去就没人负责。</span>税一直收，却收进团队口袋，持币者一分钱拿不到。</p>
        <p><span className="font-semibold text-black">流动性随时被抽走。</span>LP 留在团队手里，价格涨起来就撤池、改配或转走，剩下的人接一个空池。</p>
        <p>对应的四个解法就是 Fairbackers 的四根支柱：同笔交易原子发射、权限在发射时即放弃、税收自动回流给持币者、LP 永久锁定不可撤回。</p>
        <p>合约无增发，无冻结，无转账税。交易费率、分账比例、自动销毁、自动加池、LP 永久锁定、5% 预留与释放曲线、发币费 0.01 SOL、分红与加池的执行档位，全部是编译期常量，链上不存在修改入口。可变面只有三处，且全部要 admin 签名：三个收款地址（运营收款 ops_owner、分红签名 dividend_authority、回购与日常执行 ops）、曲线与迁移白名单的登记与启停、以及全局暂停开关 paused。admin 本身走两步移交（先提名、再由新 admin 自己接受），不存在单笔交易直接换人。升级权在主网弃权之前保留在部署密钥手里，弃权是单独、可验证的一步——弃权之后程序不可替换。逐条权限见 IMMUTABILITY.md。</p>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">二、协议机制</h2>

      <h3 className="mt-8 font-semibold text-black">2.1 一键部署</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        在 Launch 页面只需填写名称、符号、图片与元数据，选定 85% 的出口（创作者钱包 / FAIR 加池金库 / 创作者自己的程序账户，三选一，发币时一次写死），以及可选的首次买入，并支付 0.01 SOL 的发币手续费。总量（10 亿枚）、费率（曲线阶段 1.5%、迁移后池 0.5%）、迁移门槛（400 SOL）、供给切分（70 / 30 / 0）由协议模板固定，页面上没有可改的输入框。所有通过协议发射的代币共享同一套合约逻辑，参数写死在模板里，之后不可修改。
      </p>

      <h3 className="mt-8 font-semibold text-black">2.2 费率结构（分两套，别混）</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        曲线阶段与迁移后是两套费率，以 SOL 一侧结算扣除，钱包之间互相转账免费，无管理员修改入口：<span className="font-semibold text-black">曲线阶段 1.5%</span>（DBC 协议固定抽 20%，creator 桶拿 80%——母币这一桶就是协议自己），<span className="font-semibold text-black">迁移后 0.5%</span>（OnlyB，DBC 抽 20%，剩余归永久锁定 LP）。<span className="font-semibold text-black">FAIR 母币</span>的费用按 40 / 30 / 20 / 10 四档分配至销毁、持币者分红、加池与运营；<span className="font-semibold text-black">通过协议发射的新币</span>，按 85 / 10 / 5 分配：85% 结算给发币时选定的出口、10% 买入 FAIR 并立即销毁、5% 以 SOL 结算直接进入 FAIR 加池金库（与母币费用的 10% 合并计数，金库余额超过 5 SOL 档位即由 keeper 触发一次加池（链上只接受 config.ops 签名）——档位是编译期常量），详见 3.2。
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        曲线阶段收 1.5%，由曲线程序在成交时于 SOL 一侧扣除：其中 20%（0.3%）归 Meteora / DBC 协议，80%（1.2%）归项目方。曲线只在开盘后最浅、最容易被狙击的时段运行，把费率抬到 1.5% 是为了让抢跑者的往返成本高到不划算；没有转账税，也没有第二笔叠加。
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        迁移后的池降到 0.5%，以 <span className="font-semibold text-black">OnlyB 模式</span>运行：无论买入还是卖出，都只在 SOL 一侧扣，FAIR 一侧始终为零，所以这笔钱全部以 SOL 结算。其中 20% 由 Meteora 协议直接收取、<span className="font-semibold text-black">不进入 FAIR 的分账</span>；剩下的 80%（40 bps SOL）归 LP 侧——协议持有的永久锁定 position 按其所占流动性份额参与分配，第三方 LP 进入会稀释协议实得（见 3.4 节稀释说明）。用户单程只付 0.5%，一次买入再卖出往返约 1%，另加正常滑点，不存在双向重复扣费。
      </p>

      <h3 className="mt-8 font-semibold text-black">2.3 自动销毁</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        进入销毁池的代币由金库账户直接调用 Burn 指令销毁（Token-2022 原生支持），链上总供应量立即减少。总供应上限为 10 亿枚，且 mint 权限在发射时即置空（硬编码、无管理员入口），任何人都无法增发，总供应因销毁而单向减少。任何人都可以比对当前总供应量与 10 亿上限的差值，核对实际销毁量，不存在&quot;团队声称但实际未销毁&quot;情况。
      </p>

      <h3 className="mt-8 font-semibold text-black">2.4 持币分红</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        分红不按固定周期。分红金库的 SOL 累计到 20 SOL 即可发起一轮（单轮上限 200 SOL，多出的部分留在金库给下一轮）：对 FAIR 真实持仓做快照（排除协议金库与池子账户），按持仓占比写入链上 Merkle 根（分层平衡树，持有人数不设隐含上限；每份 proof 在开轮前先折回根自检，折不回就不开轮）。持币者在官网「分红金库」处自行申领 SOL，不需要质押，合约按申领记录逐笔核销，重复申领会被拒绝。触发只看金库余额，与时间周期无关。未申领的份额留在金库滚入下一轮；单地址本轮应得不足 0.01 SOL 的不进入分配表，这部分零头留在金库、由后续轮次按当时快照分配（不记在某人名下，也不是替他保管）。
      </p>
      <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
        分红金额完全取决于该周期的交易量与税收、以及平台的发币量与成交，没有保底，可能为零。不存在&quot;持有即稳定收益&quot;。
      </div>

      <h3 className="mt-8 font-semibold text-black">2.5 防 MEV 发射</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        曲线首发阶段，开盘第一笔定价由合约决定，不存在&quot;抢先进池&quot;这个动作；建池与首次买入在同一笔交易内原子执行，任一失败整笔回滚。迁移与后续加池均为普通公开交易（代码不经 Jito Bundle 提交）：原子性只保证同笔交易内部无法插单，跨交易的夹单与套利等 MEV 风险客观存在——公开交易池始终存在被机器人套利的可能。
      </p>

      <h3 className="mt-8 font-semibold text-black">2.6 权限模型</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">发射时执行以下动作，全部可在链上验证：</p>
      <ul className="mt-2 space-y-1.5 pl-5 text-sm leading-7 text-black/70">
        <li className="list-disc">mint authority 置空——此后任何人无法增发，10 亿是不可突破的上限，总量只随销毁单向减少</li>
        <li className="list-disc">freeze authority 置空——无法冻结任何钱包</li>
        <li className="list-disc">元数据 update authority 置空——名称、符号、图片上线后不可被改名（防止以同名同图冒充）</li>
        <li className="list-disc">税率与分配参数写入合约后不可变更，无管理员修改入口</li>
        <li className="list-disc">流动性凭证永久锁定在合约 PDA 中，不可撤回、不可改配、不可转移</li>
      </ul>
      <p className="mt-3 text-xs leading-6 text-black/50">
        唯一不随发射事务放弃的是程序的升级权：主网发射时它仍在部署密钥手里（灰度期保留单签，运行稳定后移交 2/3 多签），弃权是之后单独、可验证的一步。我们不会把&quot;已经弃权&quot;写成发射当天的事实——弃权后链上显示 <span className="font-mono text-xs">Upgrade Authority: none</span>，在那之前，请把&quot;程序不会被替换&quot;当作一个有明确边界、可自行核对的信任假设，而不是既成事实。
      </p>

      <h3 className="mt-8 font-semibold text-black">2.7 税金如何真正到手</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        费用不在代币转账环节收取——钱包之间互相转账是免费的、一分不扣。它只在池子成交（买入或卖出）的那一刻、在 SOL 一侧结算，由交易指令一次性扣除并直接记入协议金库。费用从第一秒起就是 SOL，协议从不把收到的代币卖成 SOL，因此不存在&quot;先把币卖掉、再换成 SOL&quot;这一步，也不存在可被狙击的卖出时点。keeper 定时把金库里的 SOL 按 40 / 30 / 20 / 10（母币）或 85 / 10 / 5（子币）拆分并转账，每一步在浏览器上都能查到指令与金额。
      </p>
      <h4 className="mt-6 font-semibold text-black">2.7.1 税权只有一把钥匙</h4>
      <p className="mt-2 text-sm leading-7 text-black/70">
        税金金库的提款权只有一把钥匙：<span className="font-mono text-xs">config</span> PDA（<span className="font-mono text-xs">[b&quot;config&quot;]</span> 派生）。任何外部钱包都无法签发提款；结算指令由 keeper 发起，但签名者是 config PDA 自己（<span className="font-mono text-xs">invoke_signed</span>），keeper 只能推动、不能改变任何一个 lamport 的去向。审计方只需核对一次 seeds 推导即可独立验算，无需读合约源码。
      </p>
      <h4 className="mt-6 font-semibold text-black">2.7.2 结算不产生二次扣税</h4>
      <p className="mt-2 text-sm leading-7 text-black/70">
        税款以 SOL 入账，分账是纯 SOL 转账，不存在&quot;提现时再被扣一道 0.5%&quot;的逐轮衰减。每一轮结算到账恒等于金库余额按比例切分的结果，逐 lamport 可复算，85 / 10 / 5 与 40 / 30 / 20 / 10 都不会被二次侵蚀。
      </p>
      <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
        不卖币，也就没有砸盘时点。税从第一秒就是 SOL，协议全程不把代币卖成 SOL；唯一动用 SOL 的主动行为是注池——把加池金库里累计的 SOL 与预留的 FAIR 组成 LP，注入后立即永久锁定。因此用户看到的&quot;卖出压力&quot;只来自正常交易，不来自协议自身的换仓动作。
      </div>

      <h3 className="mt-8 font-semibold text-black">2.8 FAIR 母币的开发者预留</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        FAIR 是 Fairbackers 的母币，总量 10 亿枚。与平台后续发行的所有新币不同，FAIR 为覆盖审计、前端托管与初期开发，预留 <span className="font-semibold text-black">5%（50,000,000 枚）</span>给开发者；这 5% 只有一份，总量按 65 / 30 / 5 切分为曲线可售 6.5 亿、迁移池 3 亿与预留 5,000 万。
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        5% 不是发币后再转，而是<span className="font-semibold text-black">创世即写进池子参数</span>：曲线池的 <span className="font-mono text-xs">leftover</span> 在创建时就指向链上的 <span className="font-mono text-xs">dev_vault</span> 账户（PDA：<span className="font-mono text-xs">[b&quot;dev_vault&quot;]</span>），合约在登记母币时现场核对这一项——指向任何别的地址都会被链上拒绝（<span className="font-mono text-xs">LeftoverReceiverMismatch</span>）。这 5,000 万枚的曲线数学走不到，迁移完成、绑池之后由 keeper 发一笔 DBC 的 <span className="font-mono text-xs">withdraw_leftover</span>，一次性提进 dev_vault 名下的代币账户，数量足额 50,000,000 枚，提币不扣税。此后它只能通过 <span className="font-mono text-xs">harvest_dev_vesting</span> 指令流向初始化时写死的 <span className="font-mono text-xs">config.dev_beneficiary</span>——该地址写入后没有任何 setter 可以改，任何人（包括开发者本人）都无法把钱改投他处，第三方也可以代为触发释放，资金去向由合约固定。
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">释放规则：</p>
      <ul className="mt-2 space-y-1.5 pl-5 text-sm leading-7 text-black/70">
        <li className="list-disc">计时起点是<span className="font-semibold text-black">迁移绑池（bind_pool）那一刻</span>，不是发币时刻——提前起算等于把锁仓缩水，链上不做这件事</li>
        <li className="list-disc">绑池起 <span className="font-semibold text-black">180 天</span>为 cliff（全部锁定），期间可领取数量为 0，提前调用直接被 <span className="font-mono text-xs">VestingNotStarted</span> 拒绝</li>
        <li className="list-disc">cliff 结束后每 30 天释放总量的 10%，共 10 期，每期 5,000,000 枚</li>
        <li className="list-disc">第 <span className="font-semibold text-black">480 天（约 16 个月）</span>释放完毕；任一时刻可领取的累计量 = floor((已过天数 − 180) / 30) × 10%，重复领取不会超发</li>
        <li className="list-disc">每次释放是一笔普通 Token-2022 转账，<span className="font-semibold text-black">转账环节不扣任何税</span>：费率只在池子成交时于 SOL 一侧收取，与钱包间转账无关，所以每期 5,000,000 枚全额到账</li>
      </ul>
      <p className="mt-3 text-sm leading-7 text-black/70">
        该收款地址在初始化时一次性写入、永久不可更改，链上公开可查（可填硬件钱包或多签地址，写入后无任何轮换入口；它也不在 admin 可改的三个地址清单里）。不设解锁后门、不设任何二次调整或追加预留的入口；与常见的 20% 团队份额相比，这里只有 5%、有明确时间表、有可查地址。平台后续发射的子币一律零预留，创作者收入只来自 85% 的交易税分成——两套规则的完整差异见第三章对照表。
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">三、代币经济</h2>
      <div className="mt-4 overflow-x-auto wp-card">
        <table className="w-full text-sm">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-b border-black/5 last:border-0">
                <td className="w-40 px-4 py-3 align-top text-black/50">{k}</td>
                <td className="px-4 py-3 font-semibold text-black">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="mt-8 font-semibold text-black">母币与子币：两套规则对照</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        FAIR 是平台母币，为覆盖审计、前端托管与初期开发设有开发者预留；平台上线的每一个新币沿用零预留的公平发射标准。这不是两套标准，而是分层的设计选择——下表把差异一次写清，不留任何需要&quot;事后发现&quot;的隐含份额。
      </p>
      <div className="mt-3 overflow-x-auto wp-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/10">
              <th className="w-32 px-4 py-2 text-left text-xs font-normal text-black/40">项目</th>
              <th className="px-4 py-2 text-left text-xs font-normal text-black/40">FAIR 母币</th>
              <th className="px-4 py-2 text-left text-xs font-normal text-black/40">平台发射的新币</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['总量', '1,000,000,000 FAIR（固定）', '1,000,000,000（固定）'],
              ['开发者预留', '固定 5%（50,000,000 枚），创世锁定归属 dev_vault、迁移时一次性到账；到账后 180 天 cliff + 10 期月度释放，第 480 天释放完毕', '0（无任何预留，项目方不持币）'],
              ['供给切分', '5% 锁定 / 65% 曲线 + 30% 迁移池（6.5 亿 / 3 亿）', '0 预留：70% 曲线 / 30% 迁移池（7 亿 / 3 亿）'],
              ['曲线阶段费率（SOL 侧结算）', '1.5%（协议抽 20%，项目方 80%）', '1.5%（协议抽 20%，项目方 80%）'],
              ['迁移后池费率（SOL 侧结算）', '0.5%（OnlyB）', '0.5%（OnlyB）'],
              ['费用分配', '销毁 40% / 分红 30% / 加池 20% / 运营 10%', '创作者 85% / 回购销毁 FAIR 10% / FAIR 加池 5%'],
              ['开发者收入来源', '运营档 10% + 预留份额的月度释放', '0.01 SOL 发币费，无其它'],
            ].map(([k, a, b]) => (
              <tr key={k} className="border-b border-black/5 last:border-0">
                <td className="w-32 px-4 py-3 align-top text-black/50">{k}</td>
                <td className="px-4 py-3 align-top font-semibold text-black">{a}</td>
                <td className="px-4 py-3 align-top font-semibold text-black">{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="mt-8 font-semibold text-black">3.1 税收分配细则</h3>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {alloc.map((a) => (
          <div key={a.k} className="rounded-lg border border-black/10 bg-white/60 p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold text-black">{a.k}</span>
              <span className="text-lg font-bold text-purple-700">{a.v}</span>
            </div>
            <p className="mt-1 text-xs leading-5 text-black/50">{a.d}</p>
          </div>
        ))}
      </div>

      <h3 className="mt-8 font-semibold text-black">3.2 通过协议发射的新币：85 / 10 / 5</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        经协议发射的子币，成交费在 SOL 侧实时结算，按 <span className="font-semibold text-black">85% / 10% / 5%</span> 三路拆分：<span className="font-semibold text-black">85%（创作者份额）</span>：出口在发币那一笔交易里<span className="font-semibold text-black">三选一定死</span>——创作者钱包、FAIR 加池金库（公益项目，增厚 FAIR 整体流动性）、或创作者自己的程序账户（实现子币自身价值捕获，例如自建分红/销毁合约）。写完即不可改：合约里没有任何 setter，也不存在&quot;发射后再绑一次&quot;的入口，更没有&quot;绑定失败回落&quot;的中间态——选之前就得准备好，选完就是终局。选第三出口时链上当场核验四条：目标不能由 System 程序持有（普通钱包会被拒）、不能是可执行程序账户、不能是本协议自己的 PDA、且必须已付租金；资金进入后按那个程序的逻辑执行，平台不参与后续调度。<span className="font-semibold text-black">10%</span>：用于回购并销毁 FAIR 母币。<span className="font-semibold text-black">5%</span>：进 FAIR 加池金库，增厚 FAIR 流动性。子币成交费不进入平台运营金库；10% 与 5% 的接收方为协议全局配置，所有子币统一执行，发币者不可更改。发币时另收 <span className="font-semibold text-black">0.01 SOL</span> 固定手续费，直接进运营金库。
      </p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-black/10 bg-white/60 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-black">创作者</span>
            <span className="text-lg font-bold text-purple-700">85%</span>
          </div>
          <p className="mt-1 text-xs leading-5 text-black/50">发币时三选一（创作者钱包／FAIR 加池金库／自己的程序账户），一次写死，无 setter、不可改、不存在事后绑定或回落</p>
        </div>
        <div className="rounded-lg border border-black/10 bg-white/60 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-black">回购并销毁 FAIR</span>
            <span className="text-lg font-bold text-purple-700">10%</span>
          </div>
          <p className="mt-1 text-xs leading-5 text-black/50">以 SOL 结算的 10% 用于买入 FAIR 并立即销毁，生态越活跃 FAIR 总量越少</p>
        </div>
        <div className="rounded-lg border border-black/10 bg-white/60 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-black">FAIR 加池金库</span>
            <span className="text-lg font-bold text-purple-700">5%</span>
          </div>
          <p className="mt-1 text-xs leading-5 text-black/50">该币税的 5% 以 SOL 结算直接进入 FAIR 加池金库（不给该币单独建池），与母币税的 20% 档里的加池部分合并计数；金库余额超过 5 SOL 档位即触发一次 5 SOL 的加池（档位为编译期常量，由 keeper 推动；链上只接受 config.ops 签名）</p>
        </div>
      </div>
      <div className="mt-3 rounded-lg border border-black/10 bg-white/60 px-4 py-3 text-xs leading-6 text-black/60">
        这个逻辑的含义：每多一个在协议上跑起来的币，就给 FAIR 增加一份买盘并带走一份供应，同时新币税里的 5% 以 SOL 结算归入 FAIR 加池金库，让 FAIR 自己的池子随生态交易变厚、滑点下降。反过来，没有币在协议上跑，FAIR 就没有支撑——母币的价值绑在生态活跃度上，而不是靠向新发币抽税。
      </div>
      <div className="mt-3 rounded-lg border border-black/10 bg-white/60 px-4 py-3 text-xs leading-6 text-black/60">
        创作者 85% 这一档的三个出口，在 <span className="font-mono text-xs">create_child_token</span> 那一笔交易里用 <span className="font-mono text-xs">exit_mode</span> 一次定死：<span className="font-mono text-xs">0 = 创作者钱包</span>（默认）、<span className="font-mono text-xs">1 = FAIR 加池金库</span>（公共物品型项目放弃分成）、<span className="font-mono text-xs">2 = 创作者指定的程序账户</span>（<span className="font-mono text-xs">exit_program</span>，例如自建的分红／销毁合约，实现子币自身的价值捕获）。发完之后三者的落点都写进了 <span className="font-mono text-xs">token_config</span>，没有任何指令能改：不存在 <span className="font-mono text-xs">set_token_fee_route</span> 这类事后绑定入口，也不存在&quot;绑定失败按原选项回落&quot;的分支——第三出口填错就是发币交易直接失败，整笔回滚，不会留下一个&quot;以为定向了、其实还进自己钱包&quot;的币。第三出口的账户在链上被四道条件同时校验：owner 不能是 System 程序（普通钱包被拒）、不能是 executable 程序账户、owner 不能是本协议、且必须已付租金；满足后才允许发币。
      </div>

      <div className="mt-3 rounded-lg border border-black/10 bg-white/60 px-4 py-3 text-xs leading-6 text-black/60">
        加池金库里的 SOL 有两路来源：一是 FAIR 母币税流动性档（20%）里的一半——即占全部税收的 10%——以 SOL 结算划入的 SOL，二是平台发射的新币税里 5% 以 SOL 结算直接划入的 SOL。两路进的是同一个加池金库；余额超过 <span className="font-semibold text-black">5 SOL 档位</span>后，<span className="font-mono text-xs">add_liquidity_vault</span> 只能由登记在 <span className="font-mono text-xs">config.ops</span> 的执行人（keeper 热钥）签名调用，一次恰好花 5 SOL，多一 lamport 少一 lamport 都会被拒。<br />每笔加池本身就是一次对 FAIR 的买盘：这 5 SOL 的一半（2.5 SOL）在加池的同一笔交易内按市价买入 FAIR，另一半留作 SOL，两部分配对后注入池子，买入带链上下限（<span className="font-mono text-xs">min_fair_out</span>）防滑点。买到的 FAIR 直接用于这次加池：合约对两侧各做一次利用率断言——SOL 侧实际动用必须达到本笔配对预算（2.5 SOL）的 90%，FAIR 侧实际配进池子的量必须达到本笔买入量的 90%（<span className="font-mono text-xs">MIN_PAIR_USED_BPS = 9000</span>），任一侧不达标整笔回滚；keeper 在交易后再核一次残余，超过一成即判失败退出。所以「买了只配一部分」的残留最多一成，且不可能静默通过。加完在同一笔交易里立即永久锁定。所以加池既不卖出 FAIR、也不额外印币：它把金库里的 SOL 变成&quot;一半买盘 + 一半池深&quot;。加池用的 FAIR 本币侧就是这笔买入的 FAIR，加上领取池费时留在协议账户的代币侧，不存在任何额外储备账户可动。<br />护栏全部是编译期常量：单次恰好 5 SOL、金库必须留有余量（不能把金库清到 0）、以及按池内实时 sqrtPrice 与 liquidity 现算的 6% 滑点地板（MAX_SLIPPAGE_BPS = 600，调用方传的 <span className="font-mono text-xs">min_fair_out</span> 只能在它之上加严，不能放宽）。keeper 侧的预期产出取自 cp-amm 官方报价（含基础费、动态费与跨 tick 计价），地板是「单区间、不含手续费」的闭式解，与官方可成交量之间有实测 2.411% 的费差：原 3% 地板只剩 0.6% 余量，价格或费率一变就会永久 revert，现已放宽到 6%（留约 3.6% 缓冲，最坏价差与回购的 10% 同量级）。方向仍是 fail-closed——差得多就不加池，绝不降低地板。加池不设累计上限、也不存在到顶 sweep；只要金库超过档位、滑点检查通过，同一套买入、配对、永久锁定就继续跑。
      </div>

      <h3 className="mt-8 font-semibold text-black">3.3 发行原则</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        公平发射意味着没有预售轮、没有私募折扣、没有白名单、没有内部价。平台发射的每一个新币都是零预留：任何人在同一时刻、以同一个起点价格买入，价格由链上曲线按买入量自动抬升，规则写死在合约里，发币方无法在过程中改价或插队。
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        协议自身不抽取代币作为费用，运营成本从发币固定手续费（0.01 SOL）与交易税的运营部分支出。唯一的例外是 FAIR 母币自身为覆盖审计与初期开发预留的 5%（见 2.8）——该份额创世即写进池子参数、迁移绑池时到账、180 天后按月度释放、收款地址写死且公开可查。
      </p>

      <h3 className="mt-8 font-semibold text-black">3.4 首发机制与流动性安排</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        首发走链上曲线（bonding curve），而不是自建公募、也不是一次性把全部供应砸进池子。原因是流动性深度只取决于池子里的 SOL 一侧：供应全倒进池子只会把单价压到极低，一个大额买单就能吃掉几个百分点。曲线把定价过程公开化，也让筹措到的 SOL 直接成为池子的深度。
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        这套机制已于 <span className="font-semibold text-black">2026-12-25</span> 在主网执行：母币当日建曲线池并公开交易（发行交易 <span className="font-mono text-xs break-all">LBMLh4GPWNwpTeGGjh8Zs6QgwzuoguUEozH5YqofvcCLCMMcveDEHHmzjwhRtuQ3eFBnPkVQNfs45TYBN13GjQq</span>，slot 485,827,675）。截至 2026-12-26，曲线累计约 28.72 SOL（进度 7.2%），尚未达到 400 SOL 的毕业门槛，因此下方迁移与建池参数仍按设计值列出，主池尚未产生。
      </p>
      <div className="mt-3 overflow-x-auto wp-card">
        <table className="w-full text-sm">
          <tbody>
            {[
              ['曲线发售数量', '650,000,000 枚（占总量 65%）'],
              ['起始 FDV', '约 284.02 SOL（按发币日 SOL ≈ $59.7 计约 $16,953，开盘单价约 $0.00001695）'],
              ['曲线总募资', '400 SOL（整数迁移阈值，达到即毕业）'],
              ['迁移进池数量', '300,000,000 枚（30%）+ 400 SOL'],
              ['主池实收', '299,400,000 枚 + 399.2 SOL（扣除 DBC 协议 0.2% 迁移费后）'],
              ['迁移费', 'DBC 协议固定 0.2%（双向）：代币侧 600,000 枚、SOL 侧 0.8 SOL，不可关闭；FAIR 不额外收费'],
              ['主池开盘价', '约 1.33333e-6 SOL/枚（约 $0.0000796，FDV 约 1,333.33 SOL ≈ $79,587），为起始价的约 4.694 倍，与曲线迁移价完全连续'],
              ['曲线手续费', '1.5%（协议固定抽 20% 即 0.3%，其余 1.2% 归项目方，不叠加）'],
              ['深度储备', '0 枚进池；开发者预留 5%（50,000,000 枚）创世锁定、迁移时一次性到账 dev_vault，不进池、不抛售'],
              ['交易池手续费', '0.5%（OnlyB，仅 SOL 侧）'],
            ].map(([k, v]) => (
              <tr key={k} className="border-b border-black/5 last:border-0">
                <td className="w-40 px-4 py-3 align-top text-black/50">{k}</td>
                <td className="px-4 py-3 font-semibold text-black">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm leading-7 text-black/70">
        曲线卖满后自动迁移成交易池，流动性就是曲线筹到的 SOL，发币方不需要先垫付建池资金。供给怎么切由参数写死，不靠人定：<span className="font-semibold text-black">totalTokenSupply = 1,000,000,000</span>、<span className="font-semibold text-black">leftover = 50,000,000</span>（5%，创世即归属 dev_vault）、<span className="font-semibold text-black">percentageSupplyOnMigration = 30</span>（迁移进 DAMM 的是 300,000,000 枚），曲线可售部分为 650,000,000 枚（65%），三者严格相加等于 10 亿枚。换一种说法：总量按 65 / 30 / 5 切分——6.5 亿走曲线、3 亿进迁移池、5,000 万预留。实测（本地测试网快照）：swapBaseAmount = 650,000,000 枚、migrationBaseThreshold = 300,000,000 枚、leftover = 50,000,000 枚；migrationQuoteThreshold = 400 SOL 整数（SDK 实测：起始价 ≈ 0.000000284024 SOL／枚，迁移价 ≈ 0.00000133333 SOL／枚，全程约 4.694 倍，FDV ≈ 1,333.33 SOL）。迁移按 DBC 协议固定费率收 0.2%（双向，写死在程序里、改 config 关不掉）：代币侧扣 600,000 枚、SOL 侧扣 0.8 SOL，实际进池 299,400,000 枚 + 399.2 SOL；FAIR 自身不额外收费，迁移路径上也没有转账税。预留的 5,000 万枚既不进池、也不从池里卖出，它留在 DBC 池里表现为&quot;未卖完&quot;，迁移完成后由 keeper 发一笔 <span className="font-mono text-xs">withdraw_leftover</span> 一次性提到 dev_vault，再从 dev_vault 按 180 天 cliff + 10 期月度释放。费用由 keeper 定时结算：把金库里的 SOL 按协议比例拆分到销毁、分红、加池与运营四档，全部是纯 SOL 转账。另有一条容易被忽略的硬约束：<span className="font-semibold text-black">400 SOL 不是页面上的建议值</span>——合约登记一枚币时会直接读所引用那张表里的 threshold 字段，必须<span className="font-semibold text-black">恰好等于 400 SOL</span>、总量必须恰好 10 亿，任何偏离都以 <span className="font-mono text-xs">CurveShapeMismatch</span> 拒绝登记。所以&quot;换一张低阈值表便宜毕业&quot;在链上不成立。
      </p>
      <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
        两个必须知道的细节。第一，迁移费是 DBC 协议固定的 0.2%、双向扣取且无法关闭：实测代币侧扣 600,000 枚、SOL 侧扣 0.8 SOL，主池实收 299,400,000 枚 + 399.2 SOL；FAIR 不额外抽一分。第二，预留的 5,000 万枚在 DBC 池里长期处于&quot;未卖完&quot;状态，迁移不会把它搬进 DAMM 池，也不会被抛售——它只能由 keeper 发 <span className="font-mono text-xs">withdraw_leftover</span> 提到 dev_vault；这笔提取与池子流动性无关，不改变价格。
      </div>

      <h4 className="mt-6 font-semibold text-black">3.4.1 迁移阶段的四条硬约束（实测）</h4>
      <p className="mt-2 text-sm leading-7 text-black/70">
        第一，迁移费档位必须是 <span className="font-mono text-xs">Customizable</span>，它对应官方常量 <span className="font-mono text-xs break-all">A8gMrEPJkacWkcb3DGwtJwTe16HktSEfvwtuDh2MCtck</span>；档位与该地址强绑定，换成 FixedBps100 会被链上直接拒绝（<span className="font-mono text-xs">InvalidMigrationFeeOption</span>）。第二，迁移后的池费模式为 <span className="font-mono text-xs">OnlyB</span>（DBC config 传 <span className="font-mono text-xs">QuoteToken</span>，迁移后 DAMM 池 <span className="font-mono text-xs">collectFeeMode = 1</span>，费用只在 SOL 侧计收，FAIR 侧恒为零），<span className="font-mono text-xs">compounding_fee_bps = 0</span>，与转账税机制完全解耦。第三，迁移费不是 0：DBC 程序内写死 <span className="font-mono text-xs">PROTOCOL_LIQUIDITY_MIGRATION_FEE_BPS = 20</span>（0.2%，双向），实测代币侧扣 600,000 枚、SOL 侧扣 0.8 SOL，主池实收 299,400,000 枚 + 399.2 SOL。config 里的 <span className="font-mono text-xs">migrationFeePercentage = 0</span> 只能关掉给 creator 的那一部分，关不掉这 20 bps。第四，迁移前必须给曲线池的 pool authority PDA 预充 ≥0.2 SOL 支付新建池账户的租金；付款钱包只付交易费，漏充会在建池那一步以 <span className="font-mono text-xs">insufficient lamports</span> 中断。
      </p>
      <h4 className="mt-6 font-semibold text-black">3.4.2 曲线收尾：PartialFill 买满 + ExactInput 微买跨阈值</h4>
      <p className="mt-2 text-sm leading-7 text-black/70">
        曲线的容量严格等于迁移阈值（整数 400 SOL = 400,000,000,000 lamports）。PartialFill 买满会停在容量边界（阈值 − 1 lamport），迁移进度永不到 2；事后改阈值字段又会破坏供给闭合（子币 leftover=0 时 InvalidTokenSupply）。正确收尾：先用 PartialFill 循环买满到容量边界，再补一笔 ExactInput 微买（实测 2 lamport 即可）跨过阈值触发毕业；config 的阈值字段保持精确整数不改。超出容量的部分按原额退回，买家不承担额外成本。
      </p>

      <h4 className="mt-6 font-semibold text-black">3.4.3 锁仓 LP 与池费归属</h4>
      <p className="mt-2 text-sm leading-7 text-black/70">
        迁移锁仓 LP 的 position NFT 由协议 config PDA 持有，0.5% 池费在 OnlyB 下只以 SOL 结算，结算后进入 <span className="font-mono text-xs">sol_buffer</span>，不归项目方或任何私人钱包；LP 份额永久锁定，费用收益同步归协议所有。注意：0.4% 是 LP 侧合计收入，不是固定协议收入——协议实得 = 0.4% × 协议流动性份额。情景：协议 LP 份额 100% 时实得 0.4%，50% 时 0.2%，25% 时 0.1%；第三方 LP 越多，协议份额越薄。
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        锁定的精确含义：协议加池（<span className="font-mono text-xs">auto_add_liquidity</span>）在注入流动性的同一笔交易内调用 Meteora DAMM v2 的 <span className="font-mono text-xs">PermanentLockPosition</span>，把该批新增流动性 100% 永久锁定——不是固定期限，没有到期日，不存在解锁时间表。迁移初始 LP 与后续加池的 position NFT 均由 config PDA（<span className="font-mono text-xs">[b&quot;config&quot;]</span>）持有，只有程序自身能代签，任何外部钱包（包括开发者与 keeper）都签不动；全合约不存在 <span className="font-mono text-xs">remove_liquidity</span>、<span className="font-mono text-xs">close_position</span>、<span className="font-mono text-xs">unlock</span> 或转移 position NFT 的任何指令，即没有任何撤池接口。升级权弃权之后也不可能事后新增撤池入口；在弃权之前，这条约束依赖&quot;程序不被升级&quot;这一步本身——它会以链上可核对的 Upgrade Authority 形式摆在那里，弃权是一个单独、可验证的动作，不会被含糊带过。唯一可动用的是领取池费（<span className="font-mono text-xs">claim_pool_fee</span>），LP 本金谁都撤不走。
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">四、可验证性与审计</h2>
      <ul className="mt-4 space-y-1.5 pl-5 text-sm leading-7 text-black/70">
        <li className="list-disc">合约源码开源，使用 Solana 可验证构建，构建结果与链上字节一致</li>
        <li className="list-disc">首发不做第三方审计（明确披露，不包装成「已审计」）：本版只经过内部评审、devnet 全流程回归，以及主网上线后的只读核验（记录见审计页）。审计作为上线后的独立事项推进，完成后公开机构名称、报告全文与发现的问题（含未修复项），不选择性披露</li>
        <li className="list-disc">所有权限放弃动作在发射交易中完成，任何人可在浏览器回溯该笔交易</li>
        <li className="list-disc">
          不可变性清单（第 4 条）：核心规则以编译期常量写死——母币税 40 / 30 / 20 / 10、子币税 85 / 10 / 5、曲线 1.5% 与迁移后 0.5%、母子币供给切分 65 / 30 / 5 与 70 / 30 / 0、400 SOL 迁移门槛（链上按表逐字核对）、母币 5% 预留与 180 天 cliff + 10 期月度释放、发币费 0.01 SOL、加池每次恰好 5 SOL、回购单笔上限 5 SOL、分红轮 20–200 SOL；mint / freeze / 元数据 update authority 在发射时全部置空。全程序只有 6 条 <span className="font-mono text-xs">set_*</span>，全部是 admin-only：<span className="font-mono text-xs">set_ops_owner</span>（运营收款）、<span className="font-mono text-xs">set_dividend_authority</span>（分红签名）、<span className="font-mono text-xs">set_ops</span>（回购与日常执行人）、<span className="font-mono text-xs">set_paused</span>（全局急停，只能停不能改参数）、以及白名单启停 <span className="font-mono text-xs">set_curve_active</span> / <span className="font-mono text-xs">set_damm_active</span>（只影响新登记，存量币照常跑）。admin 本身两步移交（<span className="font-mono text-xs">propose_admin</span> → 新 admin 自己签 <span className="font-mono text-xs">accept_admin</span>），不存在一笔交易直接换人。合约里不存在 set_params、close、migrate、set_upgrade_authority，也没有任何调整税率、分账比例、迁移门槛的入口。运营收款地址为 <span className="font-semibold text-black">2/3 多签</span>（Squads v4）：支出须 3 个签名人中 2 人同意；上线时若多签尚未就绪，先由单签承接，再经 admin 的 <span className="font-mono text-xs">set_ops_owner</span> 轮换过去——轮换须 admin 签名，现任持有者不能自签。升级权在主网发射时仍保留（灰度期单签，运行稳定后移交多签），弃权是之后单独一步，弃权后链上显示 <span className="font-mono text-xs">Upgrade Authority: none</span>。
        </li>
        <li className="list-disc">带外锚：程序 ID、母币 mint、构建哈希等关键地址写成 manifest 永久存于 Arweave（不可改、不可删）。官网或 DNS 一旦被劫持，签名前以该 manifest 核对钱包弹窗中的程序 ID 为准；地址与哈希见审计页第七节</li>
      </ul>
      <div className="mt-3 rounded-lg border border-black/10 bg-black/[0.02] px-4 py-3 text-xs leading-6 text-black/60">
        逐条清单与可复现的核验命令见仓库 <span className="font-mono text-[11px]">IMMUTABILITY.md</span>：<span className="font-mono text-[11px]">grep -rn &quot;pub fn set_&quot; programs/fair-core/src/</span> 恰好输出 6 条，每一条都是 admin 签名：set_dividend_authority、set_ops_owner、set_paused、set_ops、set_curve_active、set_damm_active；admin 自身只能通过 propose_admin／accept_admin 两步移交。<span className="font-mono text-[11px]">grep -rn &quot;pub fn &quot; programs/fair-core/src/lib.rs</span> 的完整指令面里不存在 set_params、pause（paused 只是停机开关，不改任何参数）、migrate、close、set_upgrade_authority；<span className="font-mono text-[11px]">close_account</span> 只出现在临时 WSOL 账户。核心比例、5% 预留与释放曲线、mint / freeze / 元数据权限均无任何修改入口。
      </div>
      <p className="mt-3 text-xs leading-6 text-black/60">三个可轮换地址（全部 admin 签名，没有一个是&quot;现任持有者自签&quot;）：运营收款 <span className="font-mono text-xs">ops_owner</span>（2/3 多签 Squads v4，支出须 3 人中 2 人同意；多签就绪前由单签承接；金库余额任何人可代推到该地址、去向由 config 钉死）、分红签名 <span className="font-mono text-xs">dividend_authority</span>（建议独立冷钱包或多签）、回购与日常执行 <span className="font-mono text-xs">config.ops</span>。轮换它们都要 admin 签名，而 admin 本身是两步移交、可先交给多签再动这些地址。开发者预留 5% 的收款地址 <span className="font-mono text-xs">dev_beneficiary</span> 不在这份清单里：初始化写入后永久写死，admin 也改不了。额度、比例与释放曲线任何情况下都不可改。</p>

      <h2 className="mt-12 text-xl font-bold text-black">五、路线图</h2>
      <ol className="mt-4 space-y-2 text-sm leading-7 text-black/70">
        <li>阶段一　合约开发与内部测试，白皮书定稿（已完成）</li>
        <li>阶段二　devnet 全流程演练与内部复核（已完成；首发不做第三方审计，审计放到上线后的独立事项）</li>
        <li>阶段三　主网发射、代币广场上线、首轮分红结算（主网发射与代币广场已于 2026-12-25 完成；首轮分红待分红金库累计到 20 SOL 门槛后开启）</li>
        <li>阶段四　多代币仪表盘、税收参数模板库（进行中）</li>
      </ol>
      <p className="mt-3 text-xs text-black/40">已完成的阶段标注实际完成日期，未完成的阶段不写具体时间点——写死日期而延期，比不写更伤信任。</p>

      <h2 className="mt-12 text-xl font-bold text-black">六、风险披露</h2>
      <div className="mt-4 space-y-2 text-sm leading-7 text-black/70">
        <p><span className="font-semibold text-black">费率即滑点。</span>曲线阶段每笔成交在 SOL 一侧扣 1.5%，迁移后降到 0.5%（钱包互转不扣），高频交易者的实际损耗显著高于名义费率。曲线期费率偏高是刻意的：那是价格最浅、狙击最凶的时段。</p>
        <p><span className="font-semibold text-black">分红不确定。</span>分红来自交易费，交易冷淡时分红趋近于零。</p>
        <p><span className="font-semibold text-black">卖出压力（已消除）。</span>费用本身就是 SOL，不需要任何卖出换仓；协议层面不存在持续卖出压力。</p>
        <p><span className="font-semibold text-black">销毁即通缩。</span>新币费中的 10% 用于买入并销毁 FAIR，母币总量会逐轮减少；通缩不等于上涨，价格仍由买卖决定。</p>
        <p><span className="font-semibold text-black">曲线费抽成。</span>曲线阶段 1.5%，协议固定抽 20%（0.3%）、项目方拿 80%（1.2%）；迁移后 0.5%，协议抽 20%（0.1%）。两段各自独立，不与任何转账税叠加。</p>
        <p><span className="font-semibold text-black">MEV 无法根除。</span>同笔原子打包只保证交易内部无法插单；跨交易的夹单与套利不能消除。</p>
        <p><span className="font-semibold text-black">合约风险。</span>未经第三方审计的合约存在未知漏洞，可能造成资金损失。</p>
        <p><span className="font-semibold text-black">升级权风险（明确披露）。</span>主网发射时升级权仍在部署密钥手里：灰度期保留单签、运行稳定后移交 2/3 多签，弃权是之后单独一步。在链上显示 <span className="font-mono text-xs">Upgrade Authority: none</span> 之前，&quot;程序逻辑不会被替换&quot;是一个需要你自行核对、并接受其边界的信任假设，而不是既成事实。核对方式：在浏览器里查程序的 ProgramData 账户，看 upgrade authority 是谁。</p>
        <p><span className="font-semibold text-black">发币固定费。</span>每次通过协议发子币收 0.01 SOL（进运营金库），与账户租金、建池租金、首次买入金额另计；发币失败整笔回滚，不会&quot;收了钱没发成币&quot;。</p>
        <p><span className="font-semibold text-black">流动性风险。</span>曲线阶段池子尚不存在，价格由曲线决定；迁移初期深度有限，大额卖出仍会严重砸价。池子深度靠加池逐步增厚，需要时间。</p>
        <p><span className="font-semibold text-black">首发阶段的费。</span>曲线买入在 SOL 侧扣 1.5%：买家为同样数量的 FAIR 多付 1.5% 的 SOL，FAIR 本身全额到账。这笔费在发射日就开始累积，需要同步启动 harvest。</p>
        <p><span className="font-semibold text-black">监管风险。</span>各司法辖区对代币发行与分红的定性不同，可能影响可用性。</p>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">七、免责声明</h2>
      <p className="mt-4 text-sm leading-7 text-black/70">
        本文档为技术与机制说明，不构成投资建议、要约或任何形式的收益承诺。FAIR 为高风险资产，价格可能归零。参与前请自行研究并自行承担全部后果。
      </p>

      <p className="mt-12 border-t border-black/10 pt-6 text-xs text-black/40 print:hidden">
        最后更新：2026 年 12 月 · v3.2 · 本文档随协议开发进度修订，以本页最新版本为准
      </p>
    </main>
  );
}

function EnBody() {
  const alloc = [
    { k: 'Burn Pool', v: '40%', d: 'Burned to the official incinerator address in timed batches, shrinking supply continuously' },
    { k: 'Holders Dividend', v: '30%', d: 'A round opens at 20 SOL; a Merkle claim table by FAIR holding ratio, claimed on the site' },
    { k: 'Liquidity Buyback', v: '20%', d: 'Buys tokens back into the pool to deepen liquidity and cut slippage' },
    { k: 'Operations', v: '10%', d: 'Contract maintenance, frontend hosting, audit and further development' },
  ];

  const rows = [
    ['Token Name', 'FAIR'],
    ['Symbol', 'FAIR'],
    ['Total Supply', '1,000,000,000 FAIR (fixed, not adjustable; authorities locked, no minting, supply shrinks only through burns)'],
    ['Curve-Stage Trade Fee', '1.5% (same for FAIR and launched tokens; wallet transfers are free)'],
    ['Post-Migration Pool Fee', '0.5% (OnlyB, SOL side only — not stacked; round trip about 1%)'],
    ['FAIR Fee Allocation', 'Burn 40% / Dividends 30% / Liquidity 20% / Operations 10%'],
    ['Launched Token Fees', 'Creator 85% / FAIR buyback-and-burn 10% / 5% sold to SOL into the FAIR liquidity vault'],
    ['Curve Fee Split', 'of the 1.5%, the protocol takes a fixed 20% (0.3%) and the project keeps 80% (1.2%)'],
    ['Pool Fee Split', 'of the 0.5%, the protocol takes 20% (0.1%) and 80% (0.4%) goes to the permanently locked LP'],
    ['Dividend Trigger', '20 SOL in the dividend vault opens a round (200 SOL cap per round); payout size depends on the fee collected that period'],
    ['Launch Fee', '0.01 SOL per child token, paid straight into the operations vault at launch (compile-time constant, no setter); pool creation, rent and an optional first buy are separate'],
    ['Developer Allocation', 'FAIR mother coin only: a fixed 5% (50,000,000 tokens), locked to dev_vault at genesis and delivered in one transfer when the curve graduates; then a 180-day cliff, 10% of the total every 30 days, fully released on day 480. Every token launched on the platform afterwards carries no allocation at all'],
    ['Distribution', 'On-chain bonding curve launch: the FAIR mother coin has a 1B fixed supply, 5% locked to dev_vault at genesis and delivered at graduation, and the total split 65% curve / 30% migration pool / 5% reserve (650M / 300M / 50M); tokens launched afterwards reuse the same curve and fee split, each with its own mint. Neither the mother coin nor launched tokens carry a depth reserve, presale, private round or allowlist'],
  ];

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-purple-700">WHITEPAPER · v3.3</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
        <span className="block sm:inline">Fairbackers</span>
        <span className="block sm:ml-2 sm:inline">Whitepaper</span>
      </h1>
      <p className="mt-4 text-sm text-gray-500">
        A fair launch protocol on Solana · design v3.3 (revised after the mainnet launch, 2026-12-26)
      </p>
      <div className="mt-6 print:hidden">
        <a
          href="/whitepaper-en.pdf?v=3.3"
          download="FAIR-Whitepaper-en-v3.3.pdf"
          className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-purple-600 to-purple-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-purple-500/25 active:translate-y-0 active:scale-[0.98]"
        >
          ↓ Download PDF
          <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wide">v3.3 latest</span>
        </a>
        <a
          href={REPO_CONTRACT}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-3 inline-flex items-center gap-2 rounded-full border border-purple-300 bg-purple-50 px-4 py-2.5 text-sm font-semibold text-purple-700 hover:bg-purple-100"
        >
          Contract source ↗
        </a>
        <a
          href={REPO_SITE}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-3 inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-4 py-2.5 text-sm font-semibold text-black/70 hover:bg-black/5"
        >
          Website source ↗
        </a>
      </div>

      <div className="mt-6 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs leading-6 text-emerald-900">
        <span className="font-semibold">Launch status (updated 2026-12-26):</span>
        The FAIR mother token launched on Solana mainnet on 2026-12-25: mint <span className="font-mono text-[11px] break-all">65Gfc7sUzok8d9CLaYBB7s1zEULbWrVQqRUzzxRRfair</span> (Token-2022, supply 1,000,000,000, mint and freeze authority revoked at issuance), curve pool <span className="font-mono text-[11px] break-all">HvpLHmeGTAx5LCG1C1HSMozz5PYzaQ7WfoTQ5jSwY8dw</span> (DBC). As of today the curve holds about 28.72 SOL — 7.2% of the 400 SOL graduation threshold — and has not migrated. Child-token issuance is open and <span className="font-mono text-[11px]">config.token_count = 3</span> on chain (mother plus two children). Every &quot;at launch&quot; or &quot;after launch&quot; statement in this document refers to that 2026-12-25 mainnet launch; the standard parameters in section 3.4 have been checked against the live deployment.
      </div>

      <div className="wp-card anim-fade-up mt-8 p-6 text-sm leading-7 text-gray-600">
        <span className="font-semibold text-gray-900">Abstract　</span>
        Fairbackers is a token launch protocol deployed on Solana. It does one thing: turn &quot;fair launch&quot; from a marketing phrase into a set of rules enforced by smart contracts. Anyone can launch a token with the same template. The path from trading fees to burns to dividends is written into the contract, and issuers cannot change tax rates, mint new supply or pull liquidity after launch. Anyone who has the contract address can verify the rules themselves instead of trusting the website.
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">1. What This Protocol Solves</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-black/70">
        <p>Thousands of tokens are created on Solana every day, and most of them fail in one of four places.</p>
        <p><span className="font-semibold text-black">Front-running at open.</span> The moment liquidity lands, MEV bots bid higher priority fees to jump ahead of buy orders, so retail fills at the top.</p>
        <p><span className="font-semibold text-black">Backdoors left by the issuer.</span> Mint authority not revoked means supply can be inflated at will; update authority not revoked means tax can be set to 99% overnight.</p>
        <p><span className="font-semibold text-black">No one is accountable afterwards.</span> Fees keep being collected, they land in the team wallet, and holders get nothing.</p>
        <p><span className="font-semibold text-black">Liquidity pulled at will.</span> When the LP stays in the team&apos;s hands, a rally is the cue to pull the pool, reconfigure it or move it elsewhere, leaving everyone else with an empty shell.</p>
        <p>Fairbackers answers each of these with a pillar of its own: atomic single-transaction launch, authorities revoked at launch, fees flowing back to holders automatically, and LP permanently locked.</p>
        <p>The contract has no minting, no freeze and no transfer tax. Fee rates, split ratios, auto-burn, auto liquidity top-up, permanent LP lock, the 5% reserve and its vesting curve, the 0.01 SOL launch fee, and the dividend / top-up execution tiers are all compile-time constants with no on-chain modification entry. Only three surfaces are mutable, and every one of them needs the admin signature: the three receiving addresses (operations <span className="font-mono text-xs">ops_owner</span>, dividend signer <span className="font-mono text-xs">dividend_authority</span>, buyback executor <span className="font-mono text-xs">config.ops</span>), the curve / migration whitelist registration and toggles, and the global <span className="font-mono text-xs">paused</span> switch. Admin itself moves in two steps (nominate, then the new admin accepts) — there is no single transaction that swaps hands. The upgrade authority stays with the deploy key until a separate, verifiable renounce step after mainnet launch; renouncing is what makes the program un-replaceable, and we do not claim it happened before it does. Itemized in IMMUTABILITY.md.</p>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">2. Protocol Mechanics</h2>

      <h3 className="mt-8 font-semibold text-black">2.1 One-Click Deployment</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        On the Launch page you only enter the name, symbol, image and metadata, pick the destination of the 85% leg (creator wallet / FAIR liquidity vault / your own program account — one of three, written once at launch), optionally add a first buy, and pay the 0.01 SOL launch fee. Total supply (1,000,000,000), the fees (1.5% on the curve, 0.5% in the post-migration pool), the migration threshold (400 SOL) and the supply split (70 / 30 / 0) are fixed by the protocol template, with no editable input on the page. All tokens launched through the protocol share the same contract logic, with the parameters hard-coded in the template and unchangeable afterwards.
      </p>

      <h3 className="mt-8 font-semibold text-black">2.2 Fee Structure (Two Separate Sets)</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        There are two fee regimes, charged on the SOL side at the trading layer, with no admin override, and wallet-to-wallet transfers are free: <span className="font-semibold text-black">1.5% on the bonding curve</span> (the DBC protocol takes a fixed 20%, the creator bucket keeps 80% — on the mother coin that bucket is the protocol itself), and <span className="font-semibold text-black">0.5% in the DAMM v2 pool after migration</span> (OnlyB; the protocol takes 20%, the rest goes to the permanently locked LP). On <span className="font-semibold text-black">the FAIR token</span>, fees are split 40 / 30 / 20 / 10 across burn, holder dividends, liquidity top-up and operations. On <span className="font-semibold text-black">tokens launched through the protocol</span>, fees are split 85 / 10 / 5: 85% settles to the creator, 10% buys FAIR on the market and burns it immediately, and 5% is sold for SOL into the FAIR liquidity vault (counted together with the mother coin&apos;s liquidity share; once the vault clears the 5 SOL tier the keeper fires one 5 SOL top-up (only config.ops can sign it on chain) — the tier is a compile-time constant) — see 3.2. The operations bucket only ever receives the mother coin&apos;s 10%; launched tokens send nothing to operations.
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        Fee take, stated plainly: the <span className="font-semibold text-black">curve charges 150 bps</span>. Meteora takes a fixed <span className="font-semibold text-black">20% of it (30 bps)</span>; FAIR&apos;s side keeps the remaining <span className="font-semibold text-black">80% (120 bps)</span>, which is the pool that the 40 / 30 / 20 / 10 and 85 / 10 / 5 splits divide. After migration the fee drops to <span className="font-semibold text-black">50 bps</span>, again with 20% (10 bps) to Meteora and 80% (40 bps) to the locked position. The curve charges more on purpose: it is the shallowest, most front-runnable window, and 1.5% makes a snipe-and-dump round trip unprofitable. compounding_fee_bps is zero, so nothing is reinvested into reserves.
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        The curve charges that 1.5% on every fill, settled in SOL; there is no transfer tax, so moving tokens between wallets, an OTC deal or a CEX deposit costs nothing.
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        The migrated pool charges 0.5%, not an additional layer, in OnlyB mode: charged on the SOL side only, in both directions, never accruing on the FAIR side. 20% goes to the Meteora protocol and does not enter FAIR&apos;s split; the remaining 80% (40 bps in SOL) goes to the LP side — the protocol-owned permanently locked position earns in proportion to its share of pool liquidity, so third-party LPs dilute the protocol&apos;s take (see the dilution note in §3.4). A user pays 0.5% one way and about 1% for a full round trip, plus normal slippage — there is no double charge.
      </p>

      <h3 className="mt-8 font-semibold text-black">2.3 Auto Burn</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        Tokens routed to the burn pool are destroyed by a Burn instruction signed by the treasury account (natively supported by Token-2022), so total supply drops immediately. Supply is hard-capped at 1,000,000,000 and the mint authority is revoked at launch with no admin entry point, so nobody can ever mint more: supply only moves down through burns. Anyone can compare current supply against the 1,000,000,000 cap to verify how much has actually been burned — no need to take the team&apos;s word for it.
      </p>

      <h3 className="mt-8 font-semibold text-black">2.4 Holder Dividends</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        Dividends are not on a fixed cycle. Once the dividend vault holds 20 SOL a round can be opened (200 SOL cap per round; the excess stays for the next one): a snapshot of real FAIR holdings (protocol vaults and pool accounts excluded) is written on chain as a Merkle root (a level-by-level balanced tree with no implicit holder cap; every proof is folded back to the root before the round opens, and a round is refused if any proof fails). Holders claim their SOL on the site under &quot;Dividend Vault&quot; — no staking — and each claim record is consumed once, so a repeat claim is rejected. The trigger is the vault balance alone, not a time cycle. Unclaimed shares stay in the vault and roll into the next round; any address whose share for a round is below 0.01 SOL is left out of that round&apos;s table, and the dust stays in the vault for later rounds to distribute under their own snapshots.
      </p>
      <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
        The payout depends entirely on trading volume and fees in that cycle, and on the platform&apos;s launch count and trading activity. There is no floor and it can be zero. Holding is not a guaranteed yield.
      </div>

      <h3 className="mt-8 font-semibold text-black">2.5 Anti-MEV Launch</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        On the curve, the opening price is set by the contract, so there is no &quot;be first into the pool&quot; race; pool creation and the first buy execute atomically inside one transaction, and any failure rolls the whole transaction back. Migration and later top-ups are ordinary public transactions (the code does not submit via Jito Bundles): atomicity only guarantees no insertion inside the same transaction, while cross-transaction sandwiching and arbitrage — MEV — remain objectively possible, because any public liquidity pool can still be arbitraged by bots.
      </p>

      <h3 className="mt-8 font-semibold text-black">2.6 Permission Model</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">These actions execute at launch and are verifiable on chain:</p>
      <ul className="mt-2 space-y-1.5 pl-5 text-sm leading-7 text-black/70">
        <li className="list-disc">Mint authority revoked — 1,000,000,000 is a hard cap that can never be raised; supply only moves down through burns</li>
        <li className="list-disc">Freeze authority revoked — no wallet can be frozen</li>
        <li className="list-disc">Metadata update authority revoked — name, symbol and image cannot be changed after launch (no look-alike swap)</li>
        <li className="list-disc">Tax and allocation parameters locked at deployment, no admin entry point</li>
        <li className="list-disc">Liquidity permanently locked in a program PDA — cannot be withdrawn, reconfigured or moved</li>
      </ul>
      <p className="mt-3 text-xs leading-6 text-black/50">
        The one thing not renounced inside the launch transaction is the program&apos;s upgrade authority: at mainnet launch it still sits with the deploy key (single key during the grey period, moved to a 2-of-3 multisig once stable), and renouncing is a separate, verifiable step afterwards. We will not describe &quot;already renounced&quot; as a launch-day fact — after renouncing the chain shows <span className="font-mono text-xs">Upgrade Authority: none</span>; before that, treat &quot;the program cannot be replaced&quot; as a trust assumption with a clear boundary you can check yourself, not as an established fact.
      </p>

      <h3 className="mt-8 font-semibold text-black">2.7 How the Tax Actually Reaches the Treasury</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        The fee is not charged on token transfers at all — wallet-to-wallet transfers are free and take nothing. It is charged only at the moment of a pool fill (a buy or a sell), settled on the SOL side and credited straight into the protocol treasury in the same instruction. From the first second the fee is SOL: the protocol never sells the received token for SOL, so there is no &quot;sell first, convert afterwards&quot; step and no predictable dump point to front-run. A keeper splits the SOL in the treasury by 40 / 30 / 20 / 10 (mother coin) or 85 / 10 / 5 (launched tokens) and transfers it out; every instruction and amount is verifiable in a block explorer.
      </p>
      <h4 className="mt-6 font-semibold text-black">2.7.1 There Is Exactly One Key to the Tax</h4>
      <p className="mt-2 text-sm leading-7 text-black/70">
        The treasury has exactly one key for withdrawals: the config PDA (seeds <span className="font-mono text-xs">[b&quot;config&quot;]</span>). No external wallet can sign a withdrawal; the keeper initiates settlement, but the signer is the config PDA itself through <span className="font-mono text-xs">invoke_signed</span>, so a keeper can push the call and cannot redirect a single lamport. Auditors can verify this with one seeds derivation, without reading the contract.
      </p>
      <h4 className="mt-6 font-semibold text-black">2.7.2 No Second Cut at Settlement</h4>
      <p className="mt-2 text-sm leading-7 text-black/70">
        Fees arrive as SOL and the split is plain SOL transfers, so there is no compounding &quot;fee taken again on withdrawal&quot; decay. Each settlement pays out exactly the treasury balance cut by the fixed ratio, reproducible lamport by lamport; neither 85 / 10 / 5 nor 40 / 30 / 20 / 10 is ever charged a second time.
      </p>
      <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
        No sale, therefore no dump point. The tax is SOL from the first second and the protocol never converts a token into SOL; the only active use of SOL is liquidity provisioning — the SOL accumulated in the liquidity vault is paired with reserved FAIR and injected as an LP, locked permanently on arrival. Any selling pressure users see comes from ordinary trading, not from the protocol rebalancing itself.
      </div>

      <h3 className="mt-8 font-semibold text-black">2.8 The FAIR Developer Allocation</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        FAIR is the platform&apos;s mother coin, 1 billion tokens. Unlike every token the platform launches afterwards, FAIR reserves <span className="font-semibold text-black">5% (50,000,000 tokens)</span> for the developer to cover audits, frontend hosting and initial development. That 5% exists only once; the total splits 65 / 30 / 5 into 650M on the curve, 300M in the migration pool and 50M reserved.
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        That 5% is not transferred after the fact: it is <span className="font-semibold text-black">written into the pool parameters at genesis</span>. The curve&apos;s <span className="font-mono text-xs">leftover</span> points at the on-chain <span className="font-mono text-xs">dev_vault</span> account (PDA <span className="font-mono text-xs">[b&quot;dev_vault&quot;]</span>) when the pool is created, and the program re-checks that field when the mother coin is registered — pointing anywhere else is rejected on chain (<span className="font-mono text-xs">LeftoverReceiverMismatch</span>). The curve math never reaches those 50,000,000; after migration and binding, a keeper sends one DBC <span className="font-mono text-xs">withdraw_leftover</span> that moves the full 50,000,000 into dev_vault&apos;s token account, untaxed. From then on it can only move through <span className="font-mono text-xs">harvest_dev_vesting</span>, and only to <span className="font-mono text-xs">config.dev_beneficiary</span>, fixed at initialisation with no setter. Nobody, the developer included, can redirect the funds, and any third party can trigger a release — the destination is enforced by the program, not by trust.
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">Release schedule:</p>
      <ul className="mt-2 space-y-1.5 pl-5 text-sm leading-7 text-black/70">
        <li className="list-disc">The clock starts at <span className="font-semibold text-black">bind_pool (migration complete)</span>, not at launch — starting it earlier would shrink the lock, and the chain does not do that</li>
        <li className="list-disc">A <span className="font-semibold text-black">180-day</span> cliff from binding: nothing is claimable during it, and calling early is rejected with <span className="font-mono text-xs">VestingNotStarted</span></li>
        <li className="list-disc">After the cliff, 10% of the total every 30 days, ten releases of 5,000,000 each</li>
        <li className="list-disc">Fully released on <span className="font-semibold text-black">day 480 (about 16 months)</span>; at any moment the cumulative claimable amount is floor((days elapsed − 180) / 30) × 10%, and repeated claims can never over-issue</li>
        <li className="list-disc">Each release is an ordinary Token-2022 transfer, and <span className="font-semibold text-black">transfer itself is untaxed</span>: the fee is charged only on a pool trade, in SOL, so all 5,000,000 arrive each time</li>
      </ul>
      <p className="mt-3 text-sm leading-7 text-black/70">
        The beneficiary is written once at initialization and can never change afterwards — it may be a hardware wallet or a multisig, but there is no rotation entry point once set, and it is not one of the three addresses the admin can rotate — and it is publicly verifiable on chain. There is no unlock backdoor and no entry point to adjust or add to the allocation. Against the usual 20% team slice this is 5%, with a published schedule and a verifiable address. Every token launched later on the platform carries zero allocation and its creator earns only the 85% tax share — the full side-by-side is in section 3.
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">3. Token Economics</h2>
      <div className="mt-4 overflow-x-auto wp-card">
        <table className="w-full text-sm">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-b border-black/5 last:border-0">
                <td className="w-44 px-4 py-3 align-top text-black/50">{k}</td>
                <td className="px-4 py-3 font-semibold text-black">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="mt-8 font-semibold text-black">FAIR vs Launched Tokens: Side by Side</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        FAIR is the mother coin and carries a developer allocation to cover audits, frontend hosting and initial development. Every token the platform launches afterwards follows the zero-allocation fair-launch standard. This is one layered design, not two standards — the table below states every difference up front, so nothing has to be discovered after the fact.
      </p>
      <div className="mt-3 overflow-x-auto wp-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/10">
              <th className="w-32 px-4 py-2 text-left text-xs font-normal text-black/40">Item</th>
              <th className="px-4 py-2 text-left text-xs font-normal text-black/40">FAIR mother coin</th>
              <th className="px-4 py-2 text-left text-xs font-normal text-black/40">Tokens launched on the platform</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['Total supply', '1,000,000,000 FAIR (fixed)', '1,000,000,000 (fixed)'],
              ['Developer allocation', 'Fixed 5% (50,000,000), locked to dev_vault at genesis and delivered at graduation; then 180-day cliff and ten monthly releases, complete on day 480', '0 (no allocation; the issuer holds no tokens)'],
              ['Supply split', '5% locked / 65% curve + 30% migration pool (650M / 300M)', 'No allocation: 70% curve / 30% migration pool (700M / 300M)'],
              ['Curve-stage fee (SOL side)', '1.5% (protocol 20%, project 80%)', '1.5% (protocol 20%, project 80%)'],
              ['Post-migration pool fee (SOL side)', '0.5% (OnlyB)', '0.5% (OnlyB)'],
              ['Fee split', 'Burn 40% / Dividends 30% / Liquidity 20% / Operations 10%', 'Creator 85% / FAIR buyback-and-burn 10% / FAIR liquidity 5%'],
              ['Developer revenue', '10% operations leg + the monthly allocation releases', '0.01 SOL launch fee; no other revenue'],
            ].map(([k, a, b]) => (
              <tr key={k} className="border-b border-black/5 last:border-0">
                <td className="w-32 px-4 py-3 align-top text-black/50">{k}</td>
                <td className="px-4 py-3 align-top font-semibold text-black">{a}</td>
                <td className="px-4 py-3 align-top font-semibold text-black">{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="mt-8 font-semibold text-black">3.1 Fee Allocation</h3>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {alloc.map((a) => (
          <div key={a.k} className="rounded-lg border border-black/10 bg-white/60 p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold text-black">{a.k}</span>
              <span className="text-lg font-bold text-purple-700">{a.v}</span>
            </div>
            <p className="mt-1 text-xs leading-5 text-black/50">{a.d}</p>
          </div>
        ))}
      </div>

      <h3 className="mt-8 font-semibold text-black">3.2 Tokens Launched Through the Protocol: 85 / 10 / 5</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        For child tokens launched through the protocol, the trading fee is settled in SOL in real time and split three ways, <span className="font-semibold text-black">85% / 10% / 5%</span>. <span className="font-semibold text-black">85% (creator share)</span>: the exit is <span className="font-semibold text-black">fixed inside the launch transaction</span>, one of three — the creator wallet, the FAIR liquidity vault (public-good projects that give up the share, deepening FAIR-wide liquidity), or the creator&apos;s own program account (value capture for the child itself, e.g. a self-built dividend / burn contract). Once written it cannot change: the program has no setter, no post-launch binding entry, and no &quot;if binding fails, fall back&quot; middle state — decide before you sign, and that is final. For the third exit the chain checks four conditions at launch: the target is not owned by the System program (a plain wallet is rejected), is not an executable program account, is not one of this protocol&apos;s own PDAs, and is rent-exempt. Once funds enter, that program&apos;s logic governs them and the platform does not schedule them afterwards. <span className="font-semibold text-black">10%</span>: buys back and burns the FAIR mother coin. <span className="font-semibold text-black">5%</span>: goes into the FAIR liquidity vault to deepen FAIR liquidity. Child fees never enter the platform operations vault; the recipients of the 10% and 5% are protocol-global config, applied uniformly to every child token and not changeable by the issuer. Launching a child token also costs a flat <span className="font-semibold text-black">0.01 SOL</span>, paid into the operations vault.
      </p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-black/10 bg-white/60 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-black">Creator</span>
            <span className="text-lg font-bold text-purple-700">85%</span>
          </div>
          <p className="mt-1 text-xs leading-5 text-black/50">Three options at launch (creator wallet / FAIR liquidity vault / your own program account), written once, no setter, no post-launch binding and no fallback</p>
        </div>
        <div className="rounded-lg border border-black/10 bg-white/60 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-black">FAIR Buyback &amp; Burn</span>
            <span className="text-lg font-bold text-purple-700">10%</span>
          </div>
          <p className="mt-1 text-xs leading-5 text-black/50">Sold for SOL, then used to buy FAIR and burn it immediately — the more the ecosystem trades, the smaller FAIR&apos;s supply</p>
        </div>
        <div className="rounded-lg border border-black/10 bg-white/60 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-black">Liquidity Vault</span>
            <span className="text-lg font-bold text-purple-700">5%</span>
          </div>
          <p className="mt-1 text-xs leading-5 text-black/50">5% of the token&apos;s fee, settled in SOL, goes straight into the FAIR liquidity vault (no separate pool for the token); it is counted together with the mother coin&apos;s liquidity share, and once the vault clears the 5 SOL tier anyone can fire one 5 SOL top-up (the tier is a compile-time constant)</p>
        </div>
      </div>
      <div className="mt-3 rounded-lg border border-black/10 bg-white/60 px-4 py-3 text-xs leading-6 text-black/60">
        The logic: every additional token running on the protocol adds a buy-and-burn bid for FAIR and removes some of its supply, while 5% of the new token&apos;s fee, settled in SOL, flows into the FAIR liquidity vault — so FAIR&apos;s own pool thickens with ecosystem trading and slippage falls. Conversely, without tokens running on the protocol FAIR has no support — the mother token&apos;s value is tied to ecosystem activity rather than funded by taxing new launches.
      </div>
      <div className="mt-3 rounded-lg border border-black/10 bg-white/60 px-4 py-3 text-xs leading-6 text-black/60">
        The three exits of the creator&apos;s 85% leg are fixed in the same <span className="font-mono text-xs">create_child_token</span> transaction through <span className="font-mono text-xs">exit_mode</span>: <span className="font-mono text-xs">0 = creator wallet</span> (default), <span className="font-mono text-xs">1 = FAIR liquidity vault</span> (public-good projects giving up the share), <span className="font-mono text-xs">2 = a program account chosen by the creator</span> (<span className="font-mono text-xs">exit_program</span>, e.g. a self-built dividend / burn contract, capturing value for the child itself). After launch all three are recorded in <span className="font-mono text-xs">token_config</span> and nothing can change them: there is no <span className="font-mono text-xs">set_token_fee_route</span>-style post-launch binding, and no &quot;binding failed, fall back to the previous option&quot; branch — a bad third exit simply fails the launch transaction and the whole thing rolls back, so you never end up with a token that looks routed but actually pays you. The third exit&apos;s account is checked against four conditions on chain: owner is not the System program (a plain wallet is rejected), not an executable account, owner is not this protocol, and it is rent-exempt. Only then does the launch go through.
      </div>

      <div className="mt-3 rounded-lg border border-black/10 bg-white/60 px-4 py-3 text-xs leading-6 text-black/60">
        The liquidity vault draws SOL from two sources: half of the 20% liquidity slice of the FAIR tax (i.e. 10% of all tax) sold for SOL, and the 5% share of every launched token&apos;s tax, sold for SOL into the FAIR vault. Both flow into the same vault; once the balance clears the <span className="font-semibold text-black">5 SOL tier</span>, <span className="font-mono text-xs">add_liquidity_vault</span> can only be signed by the executor registered as <span className="font-mono text-xs">config.ops</span> (the keeper hot key) — no privileged role on chain, but the caller must be that key, so top-up timing is not publicly callable. Each call spends exactly 5 SOL; one lamport more or less is rejected.
        <br />Every top-up is itself a bid for FAIR: half of those 5 SOL (2.5 SOL) is swapped into FAIR at market inside the same transaction, the other half stays as SOL, and the two are paired into the pool. The buy carries an on-chain floor (<span className="font-mono text-xs">min_fair_out</span>) against slippage. The FAIR bought is used by that very top-up, the contract then asserts utilisation on both sides — the SOL side must use at least 90% of that top-up&apos;s pairing budget (2.5 SOL), and the FAIR side actually paired must reach 90% of the amount bought (<span className="font-mono text-xs">MIN_PAIR_USED_BPS = 9000</span>) or the whole transaction reverts, and the keeper re-checks the residue after the trade and exits non-zero above one tenth. So a &quot;bought but only partly paired&quot; residue is capped at 10% and can never pass silently, and the whole batch is permanently locked in the same transaction. A top-up therefore neither sells FAIR nor mints any: it turns vault SOL into half a bid plus half pool depth. The FAIR side of a top-up is exactly this purchase plus the token side left behind when pool fees are claimed; there is no separate reserve account to draw on.
        <br />The guard rails are all compile-time constants: exactly 5 SOL per call, the vault must keep a remainder (never drained to zero), and a 6% slippage floor computed from the pool&apos;s live sqrtPrice and liquidity (a caller&apos;s <span className="font-mono text-xs">min_fair_out</span> can only tighten it, never loosen it). The keeper&apos;s expected output comes from cp-amm&apos;s official quote (base fee, dynamic fee and cross-tick pricing); the floor is a single-range closed form that excludes fees, and the measured fee gap to the official quotable amount is 2.411%: at 3% only 0.6% headroom was left, so any price or fee shift reverts permanently. It is now 6% (about 3.6% headroom, worst-case slippage on the same order as the 10% buyback floor), and it still fails closed — no top-up rather than a looser floor. There is no cumulative cap and no post-cap sweep: while the vault clears its tier and slippage passes, the same buy, pair and permanent-lock flow continues.
      </div>

      <h3 className="mt-8 font-semibold text-black">3.3 Distribution Principle</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        A fair launch means no presale round, no private discount, no allowlist and no insider price. Every token the platform launches is zero-allocation: everyone buys at the same starting price at the same moment, and the price rises with purchases along an on-chain curve whose rules are fixed in the contract, so the issuer cannot reprice mid-way or jump the queue.
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        The protocol does not skim tokens as a fee; operating costs are paid from the flat 0.01 SOL launch fee and the operations share of trading fees. The single exception is the 5% that FAIR itself reserves to cover audits and initial development (see 2.8) — written into the pool parameters at genesis, delivered in one transfer when the pool is bound after migration, then released monthly after a 180-day cliff, to an address fixed in the contract and publicly verifiable.
      </p>

      <h3 className="mt-8 font-semibold text-black">3.4 Launch Mechanics and Liquidity Plan</h3>
      <p className="mt-2 text-sm leading-7 text-black/70">
        The launch runs through an on-chain bonding curve — not a self-hosted public sale, and not dumping all supply into a pool at once. The reason is that pool depth depends only on the SOL side: pouring in all the supply just pushes the unit price to a very low level, where a single large buy takes several percent of supply. A curve makes pricing public and turns the SOL it raises directly into pool depth.
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        This mechanism went live on mainnet on <span className="font-semibold text-black">2026-12-25</span>: the mother coin opened its curve pool and started trading that day (launch transaction <span className="font-mono text-xs break-all">LBMLh4GPWNwpTeGGjh8Zs6QgwzuoguUEozH5YqofvcCLCMMcveDEHHmzjwhRtuQ3eFBnPkVQNfs45TYBN13GjQq</span>, slot 485,827,675). As of 2026-12-26 the curve holds about 28.72 SOL (7.2% progress) and has not reached the 400 SOL graduation threshold, so the migration and pool parameters below remain design values — the main pool does not exist yet.
      </p>
      <div className="mt-3 overflow-x-auto wp-card">
        <table className="w-full text-sm">
          <tbody>
            {[
              ['Supply sellable on curve', '650,000,000 (65% of total)'],
              ['Starting FDV', '≈ 284.02 SOL (≈ $16,953 at SOL ≈ $59.7 on launch day, opening price ≈ $0.00001695)'],
              ['Total raised on curve', '400 SOL (integer migration threshold — reaching it graduates the token)'],
              ['Migrated into pool', '300,000,000 tokens (30%) + 400 SOL'],
              ['Received by the pool', '299,400,000 tokens + 399.2 SOL (after the DBC 0.2% migration fee)'],
              ['Migration fee', 'Fixed 0.2% by the DBC program (both sides): 600,000 tokens + 0.8 SOL, cannot be disabled; FAIR charges nothing extra'],
              ['Main pool opening price', '≈ 1.33333e-6 SOL/token (≈ $0.0000796, FDV ≈ 1,333.33 SOL ≈ $79,587) — about 4.694× the start price, fully continuous with the migration price'],
              ['Curve swap fee', '1.5% (protocol takes a fixed 20% i.e. 0.3%, the other 1.2% goes to the project)'],
              ['Depth reserve', '0 tokens (no reserve clause; the issuer holds no supply)'],
              ['Pool swap fee', '0.5% (OnlyB, SOL side only)'],
            ].map(([k, v]) => (
              <tr key={k} className="border-b border-black/5 last:border-0">
                <td className="w-44 px-4 py-3 align-top text-black/50">{k}</td>
                <td className="px-4 py-3 font-semibold text-black">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm leading-7 text-black/70">
        When the curve sells out it migrates into a trading pool automatically, and that liquidity is the SOL the curve raised — the issuer never has to fund the pool upfront. The supply split is fixed by parameters, not by hand: <span className="font-semibold text-black">totalTokenSupply = 1,000,000,000</span>, <span className="font-semibold text-black">leftover = 50,000,000</span> (5%, owned by dev_vault from genesis), <span className="font-semibold text-black">percentageSupplyOnMigration = 30</span> (300,000,000 tokens go into DAMM v2), and the curve sells 650,000,000 (65%) — the three sum to exactly the 1B supply. Put another way: the total splits 65 / 30 / 5 — 650M on the curve, 300M into the migration pool, 50M reserved. SDK-measured prices: start ≈ 0.000000284024 SOL per token, migration ≈ 0.00000133333 SOL (≈ 4.694× end to end), FDV ≈ 1,333.33 SOL. Migration carries the DBC program&apos;s fixed 0.2% fee, charged on both sides and hard-coded so config cannot switch it off: 600,000 tokens leave the token side and 0.8 SOL leaves the quote side, so the pool actually receives 299,400,000 tokens + 399.2 SOL; FAIR itself charges nothing extra and there is no transfer tax anywhere in the path. The reserved 50,000,000 tokens neither enter the pool nor are sold from it; they sit in the DBC pool as &quot;unsold inventory&quot;, and after migration a keeper sends one <span className="font-mono text-xs">withdraw_leftover</span> that moves the full 50,000,000 to dev_vault, which then releases them on the 180-day cliff plus ten monthly tranches. Fees are settled by a keeper: the SOL in the treasury is split by protocol ratio into burn, dividend, liquidity and operations, all as plain SOL transfers. One hard constraint is easy to miss: <span className="font-semibold text-black">400 SOL is not a suggestion on a web page</span> — when the program registers a token it reads the threshold field of the referenced table and requires it to be <span className="font-semibold text-black">exactly 400 SOL</span>, with total supply exactly 1 billion; any deviation is rejected with <span className="font-mono text-xs">CurveShapeMismatch</span>. So &quot;graduate cheaply on a low-threshold table&quot; does not exist on chain.
      </p>
      <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
        Two details worth knowing. First, the migration fee is the DBC program&apos;s fixed 0.2%, taken on both sides and impossible to disable: 600,000 tokens and 0.8 SOL were deducted in testing, leaving the pool 299,400,000 tokens + 399.2 SOL; FAIR takes nothing extra. Second, the reserved 50,000,000 tokens stay &quot;unsold&quot; in the DBC pool until graduation; migration does not sweep them into the DAMM pool and nothing sells them — they can only be moved to dev_vault by the keeper&apos;s <span className="font-mono text-xs">withdraw_leftover</span>, which has no effect on pool liquidity and does not move the price.
      </div>

      <h4 className="mt-6 font-semibold text-black">3.4.1 Four Hard Constraints at Migration (measured)</h4>
      <p className="mt-2 text-sm leading-7 text-black/70">
        First, the migration fee tier must be <span className="font-mono text-xs">Customizable</span>, whose official constant is <span className="font-mono text-xs break-all">A8gMrEPJkacWkcb3DGwtJwTe16HktSEfvwtuDh2MCtck</span>; the tier is bound to that address, and FixedBps100 is rejected on chain (<span className="font-mono text-xs">InvalidMigrationFeeOption</span>). Second, the post-migration pool runs in <span className="font-mono text-xs">OnlyB</span> mode (DBC config <span className="font-mono text-xs">QuoteToken</span>, DAMM <span className="font-mono text-xs">collectFeeMode = 1</span>) with <span className="font-mono text-xs">compounding_fee_bps = 0</span>, fully decoupled from any transfer-tax mechanism. Third, the migration fee is not zero: the program hard-codes <span className="font-mono text-xs">PROTOCOL_LIQUIDITY_MIGRATION_FEE_BPS = 20</span> (0.2%, both sides). Measured: 600,000 tokens and 0.8 SOL deducted, pool receives 299,400,000 tokens + 399.2 SOL. The <span className="font-mono text-xs">migrationFeePercentage = 0</span> in config only removes the creator side; it cannot switch off those 20 bps. Fourth, the curve pool&apos;s authority PDA must be pre-funded with ≥0.2 SOL before migration to pay rent for the accounts created during pool initialisation; the paying wallet only covers the transaction fee, and skipping this aborts the migration with <span className="font-mono text-xs">insufficient lamports</span>.
      </p>
      <h4 className="mt-6 font-semibold text-black">3.4.2 Finishing the Curve: PartialFill to Capacity + an ExactInput Micro-Buy</h4>
      <p className="mt-2 text-sm leading-7 text-black/70">
        Curve capacity equals the migration threshold exactly (integer 400 SOL = 400,000,000,000 lamports). Looping PartialFill fills stops at the capacity ceiling (threshold − 1 lamport) and migration progress never reaches 2; editing the threshold field afterwards breaks supply closure (InvalidTokenSupply when the child&apos;s leftover is 0). The correct finish: loop PartialFill to the capacity ceiling, then add one ExactInput micro-buy (2 lamports sufficed in testing) to cross the threshold and trigger graduation; the config threshold field stays an exact integer. Anything above capacity is returned in full and the buyer pays nothing extra.
      </p>

      <h4 className="mt-6 font-semibold text-black">3.4.3 Locked LP and Who Receives the Pool Fee</h4>
      <p className="mt-2 text-sm leading-7 text-black/70">
        The locked LP position NFT created at migration is held by the protocol&apos;s config PDA; the 0.5% pool fee is charged in SOL only (OnlyB), and once settled is paid into <span className="font-mono text-xs">sol_buffer</span> and belongs to neither the project team nor any private wallet — the LP share stays permanently locked and the fee income belongs to the protocol as well. Note: 0.4% is the LP-side total, not a fixed protocol income — the protocol&apos;s actual take = 0.4% × its share of pool liquidity. Scenarios: at 100% protocol LP share the take is 0.4%, at 50% it is 0.2%, at 25% it is 0.1%; more third-party LP means a thinner protocol share.
      </p>
      <p className="mt-3 text-sm leading-7 text-black/70">
        What &quot;locked&quot; means precisely: every liquidity top-up (<span className="font-mono text-xs">auto_add_liquidity</span>) calls Meteora DAMM v2&apos;s <span className="font-mono text-xs">PermanentLockPosition</span> inside the same transaction that adds the liquidity, permanently locking 100% of that batch — not a fixed term, no expiry date, no unlock schedule. The position NFTs of both the initial migration LP and every later top-up are owned by the config PDA (<span className="font-mono text-xs">[b&quot;config&quot;]</span>); only the program itself can sign for them, and no external wallet — the developer and the keeper included — can. The contract contains no <span className="font-mono text-xs">remove_liquidity</span>, <span className="font-mono text-xs">close_position</span>, <span className="font-mono text-xs">unlock</span> or NFT-transfer instruction of any kind: there is no withdrawal interface at all. After the upgrade authority is renounced, no such interface can be added later either; before renouncing, that constraint rests on &quot;the program is not upgraded&quot;, which is itself visible on chain as the Upgrade Authority — renouncing is a separate, verifiable act, not something we gloss over. The only movable part is the pool fee income (<span className="font-mono text-xs">claim_pool_fee</span>); the LP principal can never be pulled by anyone.
      </p>

      <h2 className="mt-12 text-xl font-bold text-black">4. Verifiability and Audit</h2>
      <ul className="mt-4 space-y-1.5 pl-5 text-sm leading-7 text-black/70">
        <li className="list-disc">Contract source is open, built with Solana&apos;s verifiable build so the artifact matches the on-chain bytes</li>
        <li className="list-disc">No third-party audit is performed for this launch (stated plainly, not dressed up as “audited”): this release is covered by internal review, a full devnet on-chain regression, and read-only checks against mainnet after launch (records on the audit page). Auditing is a separate post-launch track; once done, the auditor, the full report and every finding (including unresolved ones) will be published with no selective disclosure</li>
        <li className="list-disc">All authority revocations happen inside the launch transaction and can be traced by anyone in a block explorer</li>
        <li className="list-disc">
          Immutability clause (item 4): the core rules are compile-time constants — FAIR tax 40 / 30 / 20 / 10, launch tax 85 / 10 / 5, the 1.5% curve and 0.5% post-migration fees, the supply splits 65 / 30 / 5 and 70 / 30 / 0, the 400 SOL migration threshold (checked verbatim against the table on chain), the mother coin&apos;s 5% allocation with a 180-day cliff plus ten monthly releases, the 0.01 SOL launch fee, exactly 5 SOL per liquidity top-up, the 5 SOL buyback cap and the 20–200 SOL dividend round; mint, freeze and metadata update authorities are all revoked at launch. The whole program has exactly 6 <span className="font-mono text-xs">set_*</span> instructions, all admin-only: <span className="font-mono text-xs">set_ops_owner</span> (operations receiver), <span className="font-mono text-xs">set_dividend_authority</span> (dividend signer), <span className="font-mono text-xs">set_ops</span> (buyback / routine executor), <span className="font-mono text-xs">set_paused</span> (global stop — it can only halt, never change a parameter), and the whitelist toggles <span className="font-mono text-xs">set_curve_active</span> / <span className="font-mono text-xs">set_damm_active</span> (new registrations only; live tokens keep running). Admin itself moves in two steps (<span className="font-mono text-xs">propose_admin</span> → the new admin signs <span className="font-mono text-xs">accept_admin</span>), never in one transaction. There is no set_params, close, migrate or set_upgrade_authority, and no entry point that adjusts fees, splits or the migration threshold. The operations receiver is a <span className="font-semibold text-black">2-of-3 multisig</span> (Squads v4) — spending needs 2 of 3; if the multisig is not ready at launch, a single key holds the slot first and is rotated over through the admin&apos;s <span className="font-mono text-xs">set_ops_owner</span>. Rotation always takes the admin signature, never the current holder&apos;s self-sign. The upgrade authority is held by the deploy key at mainnet launch (single key during the grey period, moved to a multisig once stable); renouncing is a separate step afterwards, after which the chain shows <span className="font-mono text-xs">Upgrade Authority: none</span>.
        </li>
        <li className="list-disc">Out-of-band anchor: program ID, mother mint, build hash and other key addresses are written into a manifest stored permanently on Arweave (immutable, undeletable). If the website or DNS is ever hijacked, verify the program ID in your wallet popup against that manifest before signing; addresses and hashes are listed in section 7 of the Audit page</li>
      </ul>
      <div className="mt-3 rounded-lg border border-black/10 bg-black/[0.02] px-4 py-3 text-xs leading-6 text-black/60">
        The itemized list and reproducible checks live in <span className="font-mono text-[11px]">IMMUTABILITY.md</span>: <span className="font-mono text-[11px]">grep -rn &quot;pub fn set_&quot; programs/fair-core/src/</span> returns exactly six entries, every one admin-signed: set_dividend_authority, set_ops_owner, set_paused, set_ops, set_curve_active, set_damm_active; admin itself only moves through propose_admin / accept_admin. The full instruction surface (<span className="font-mono text-[11px]">grep -rn &quot;pub fn &quot; programs/fair-core/src/lib.rs</span>) contains no set_params, no parameter-changing pause (paused only halts), no migrate, no close and no set_upgrade_authority; <span className="font-mono text-[11px]">close_account</span> appears only on temporary WSOL accounts. The core ratios, the 5% allocation and vesting curve, and the mint / freeze / metadata authorities have no modification entry point at all.
      </div>
      <p className="mt-3 text-xs leading-6 text-black/60">Three rotatable addresses, all admin-signed — none is &quot;the current holder self-signing&quot;: operations receiver <span className="font-mono text-xs">ops_owner</span> (2-of-3 Squads v4, spending needs 2 of 3; a single key holds it until the multisig is ready; anyone may push the vault balance to it, the destination is pinned in config), dividend signer <span className="font-mono text-xs">dividend_authority</span> (an independent cold wallet or multisig recommended), and the buyback / routine executor <span className="font-mono text-xs">config.ops</span>. Rotating any of them takes the admin signature, and admin itself can be handed to a multisig first. The 5% developer allocation&apos;s receiver <span className="font-mono text-xs">dev_beneficiary</span> is not on that list: written once at initialization and permanently fixed, the admin cannot change it either. Amounts, ratios and the vesting curve are immutable in all cases.</p>

      <h2 className="mt-12 text-xl font-bold text-black">5. Roadmap</h2>
      <ol className="mt-4 space-y-2 text-sm leading-7 text-black/70">
        <li>Phase 1　Contract development and internal testing, whitepaper finalized (done)</li>
        <li>Phase 2　Full end-to-end rehearsal on devnet plus internal review (done; no third-party audit at launch, auditing is a separate post-launch track)</li>
        <li>Phase 3　Mainnet launch, token explorer live, first dividend settlement (mainnet launch and the explorer completed on 2026-12-25; the first dividend waits for the dividend vault to reach its 20 SOL threshold)</li>
        <li>Phase 4　Multi-token dashboard, tax parameter template library (in progress)</li>
      </ol>
      <p className="mt-3 text-xs text-black/40">Completed phases carry their actual completion date; open phases carry no date — promising a date and missing it damages trust more than promising nothing.</p>

      <h2 className="mt-12 text-xl font-bold text-black">6. Risk Disclosure</h2>
      <div className="mt-4 space-y-2 text-sm leading-7 text-black/70">
        <p><span className="font-semibold text-black">Fee is slippage.</span> Every curve trade pays 1.5% on the SOL side, dropping to 0.5% after migration; high-frequency traders lose far more than the headline rate suggests. The higher curve fee is deliberate: it is the shallowest, most front-runnable window.</p>
        <p><span className="font-semibold text-black">Dividends are variable.</span> Payouts come from trading fees, so they approach zero when volume is thin.</p>
        <p><span className="font-semibold text-black">Sell pressure (eliminated).</span> The fee is SOL itself, so no selling or rebalancing is needed; there is no protocol-level continuous sell pressure.</p>
        <p><span className="font-semibold text-black">Burns mean deflation, not gains.</span> The 10% buyback-and-burn shrinks FAIR&apos;s supply round after round; a shrinking supply is not a rising price, which is still set by buyers and sellers.</p>
        <p><span className="font-semibold text-black">Curve fee cut.</span> The curve charges 1.5%: the protocol takes a fixed 20% (0.3%) and the project keeps 80% (1.2%). After migration the pool charges 0.5%, with 20% (0.1%) to Meteora. Neither stacks on a transfer tax.</p>
        <p><span className="font-semibold text-black">MEV is not removable.</span> Atomic same-transaction packing only prevents insertion inside that transaction; cross-transaction sandwiching and arbitrage remain.</p>
        <p><span className="font-semibold text-black">Contract risk.</span> An unaudited contract may hold unknown vulnerabilities that cause loss of funds.</p>
        <p><span className="font-semibold text-black">Upgrade-authority risk (disclosed).</span> At mainnet launch the upgrade authority still sits with the deploy key (single key during the grey period, moved to a 2-of-3 multisig once stable); renouncing it is a separate step afterwards. Until the chain shows <span className="font-mono text-xs">Upgrade Authority: none</span>, &quot;the program logic will not be replaced&quot; is a trust assumption you should check and accept with its boundary, not an established fact. How to check: open the program&apos;s ProgramData account in an explorer and read who the upgrade authority is.</p>
        <p><span className="font-semibold text-black">Launch fee.</span> Each child token launched through the protocol costs a flat 0.01 SOL (into the operations vault), separate from account rent, pool creation rent and any first buy; a failed launch rolls the whole transaction back, so you never pay without getting the token.</p>
        <p><span className="font-semibold text-black">Liquidity risk.</span> During the curve there is no pool at all and the price is set by the curve; early after migration depth is still thin and large sells will move price hard. Depth grows only as the reserve is added over time.</p>
        <p><span className="font-semibold text-black">Fee during launch.</span> Curve buys pay 1.5% on the SOL side: a buyer pays 1.5% more SOL for the same FAIR, and the FAIR itself arrives in full. That fee starts accruing on launch day, so harvesting must start at the same time.</p>
        <p><span className="font-semibold text-black">Regulatory risk.</span> Jurisdictions treat token issuance and dividends differently, which may limit availability.</p>
      </div>

      <h2 className="mt-12 text-xl font-bold text-black">7. Disclaimer</h2>
      <p className="mt-4 text-sm leading-7 text-black/70">
        This document describes technology and mechanics. It is not investment advice, an offer, or a promise of any return. FAIR is a high-risk asset and its price can go to zero. Do your own research and bear the full consequences.
      </p>

      <p className="mt-12 border-t border-black/10 pt-6 text-xs text-black/40 print:hidden">
        Last updated: December 2026 · v3.2 · This document is revised as the protocol develops; the current version on this page prevails
      </p>
    </main>
  );
}
