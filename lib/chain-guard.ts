// 代码层防劫持（第 2 层）：页面地址不再单信 env。
// 由 PROGRAM_ID 用 findProgramAddressSync 现场推导 config PDA，再读链上确认账户存在且 owner 就是该程序。
// 不一致分两类：真矛盾（genesis 不对 / config owner 不是本程序 / 程序账户不可执行）= tampered 红条；
// 只是「还没上线」（程序账户不存在 / config 未初始化）= undeployed 中性条，同样停签名但不喊篡改。
// 2026-12-13 修正：v1 合约没有 stats 这个 PDA，删除 stats 推导与 env 比对——
// 否则主网遗留的 statsPda 配置会让页面误判 tampered。RPC 不可达仍为 fail-closed（签名停）。
// 注意：PROGRAM_ID 本身被整体替换仍需带外锚（Arweave manifest）兜底。
import { Connection, PublicKey } from '@solana/web3.js';
import { rpcEndpointFor, type NetworkInfo } from '@/lib/networks';

export type GuardState = 'checking' | 'ok' | 'tampered' | 'unreachable' | 'undeployed';

export type GuardResult = { state: GuardState; detail: string };

/**
 * 第 3 层：clone 链防伪。
 * config PDA 存在且 owner 对，只能证明「这个 RPC 上有一个长得像的程序」；
 * 自己起一条 clone 链、把同样的程序与 config 摆进去，前两层全部通过。
 * genesis hash 是链的身份，改不了，所以在这里钉死：主网/测试网用公开常量兜底，
 * 本地链由 env 给（本地每轮重建 genesis 都变，写死会误判）。
 */
const GENESIS = (netId: string): string => {
  if (netId === 'mainnet') {
    return process.env.NEXT_PUBLIC_GENESIS_MAINNET || '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d';
  }
  if (netId === 'devnet') {
    return process.env.NEXT_PUBLIC_GENESIS_DEVNET || 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
  }
  return process.env.NEXT_PUBLIC_GENESIS_LOCALNET || '';
};

/** 与合约 seeds 常量一一对应：CONFIG_SEED = b"config"。v1 只有这一个可推导的全局 PDA。 */
export function derivePdas(programId: string): { config: string } {
  const pid = new PublicKey(programId);
  const [config] = PublicKey.findProgramAddressSync([Buffer.from('config')], pid);
  return { config: config.toBase58() };
}

export async function verifyNetwork(net: NetworkInfo): Promise<GuardResult> {
  // 该网络还没部署合约（主网待发射）：无地址可验，发射入口本来就被空 programId 拦住。
  if (!net.programId) return { state: 'undeployed', detail: '' };

  let derived: { config: string };
  try {
    derived = derivePdas(net.programId);
  } catch {
    return { state: 'tampered', detail: `PROGRAM_ID 不是合法公钥 / invalid PROGRAM_ID: ${net.programId}` };
  }

  // 链上回读：先核 genesis（链身份），再核 config PDA 存在且 owner 是该程序。
  const expectedGenesis = GENESIS(net.id);
  let lastErr = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const rpcUrl = rpcEndpointFor(net);
      const conn = new Connection(rpcUrl, { commitment: 'confirmed' });
      if (expectedGenesis) {
        const genesis = await conn.getGenesisHash();
        if (genesis !== expectedGenesis) {
          return {
            state: 'tampered',
            detail: `genesis 不匹配：链返回 ${genesis.slice(0, 10)}…，期望 ${expectedGenesis.slice(0, 10)}… / genesis mismatch`,
          };
        }
      }
      // 2026-12-15 修正（主网假警报）：先确认「程序账户本身在不在」。
      // 主网 programId 被配成 devnet 地址（或主网刚部署还没 init）时，链上什么都没有，
      // 旧逻辑直接报「config PDA 缺失 = 篡改」，红条喊「请勿签名」，把「还没上线」说成「被劫持」。
      // 现在把「程序不存在」与「config 未初始化」都归到 undeployed（中性灰条：合约未就绪，签名关闭），
      // 红条只留给真正的矛盾：genesis 不对、config 存在但 owner 不是本程序、程序账户不可执行。
      const programInfo = await conn.getAccountInfo(new PublicKey(net.programId));
      if (!programInfo) {
        return {
          state: 'undeployed',
          detail: `程序账户在 ${net.id} 上不存在 / program not found on ${net.id}: ${net.programId}`,
        };
      }
      if (!programInfo.executable) {
        return { state: 'tampered', detail: `程序账户存在但不可执行 / program account not executable: ${net.programId}` };
      }
      const info = await conn.getAccountInfo(new PublicKey(derived.config));
      if (!info) {
        return {
          state: 'undeployed',
          detail: `config 尚未创建（合约未初始化）/ config PDA not initialized yet: ${derived.config}`,
        };
      }
      if (info.owner.toBase58() !== net.programId) {
        return { state: 'tampered', detail: `config owner 不匹配 / owner mismatch: ${info.owner.toBase58()}` };
      }
      return { state: 'ok', detail: expectedGenesis ? `${derived.config} @ ${expectedGenesis.slice(0, 10)}…` : derived.config };
    } catch (e) {
      // 记下真实原因（例如代理 403 / 429），否则黄条只写「不可达」，线上排查全靠猜。
      lastErr = (e as Error)?.message || String(e);
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1500));
    }
  }
  // RPC 暂时不可达：不是篡改证据，但地址校验没完成，按 fail-closed 处理——
  // 页面出提示条、签名停交互（solana-provider 与 launch/dividend 均只放行 'ok'）。
  // 公开页面只显示通用文案；原始错误可能含 RPC URL/API key 或内部 env 名，脱敏后只进控制台日志。
  if (lastErr) {
    const redacted = lastErr
      .replace(/\s+/g, ' ')
      .replace(/https?:\/\/\S+/gi, '[url]')
      .replace(/(api[-_]?key|access[-_]?token|token)=[^&\s]+/gi, '$1=[redacted]')
      .replace(/NEXT_PUBLIC_[A-Z0-9_]+/g, '[env]')
      .replace(/(?:missing|invalid)\s+env(?:ironment)?(?:\s+var(?:iable)?)?\s*[:=]?\s*[A-Za-z0-9_.-]+/gi, '[env]')
      .slice(0, 160);
    console.warn(`[chain-guard] RPC unreachable on ${net.id}: ${redacted}`);
  }
  return {
    state: 'unreachable',
    detail: 'RPC 暂不可达，地址校验未完成，签名已暂停 / RPC unreachable, signing paused',
  };
}