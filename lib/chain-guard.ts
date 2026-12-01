// 代码层防劫持（第 2 层）：页面地址不再单信 env。
// 由 PROGRAM_ID 用 findProgramAddressSync 现场推导 config/stats PDA，
// 与 env 给的 statsPda 比对，再读链上确认账户存在且 owner 就是该程序。
// 任何一环不一致 = tampered：全局红条 + 签名入口停交互。
// 注意：PROGRAM_ID 本身被整体替换仍需带外锚（Arweave manifest）兜底。
import { Connection, PublicKey } from '@solana/web3.js';
import type { NetworkInfo } from '@/lib/networks';

export type GuardState = 'checking' | 'ok' | 'tampered' | 'unreachable' | 'undeployed';

export type GuardResult = { state: GuardState; detail: string };

/** 与合约 seeds 常量一一对应：CONFIG_SEED = b"config"，STATS_SEED = b"stats"。 */
export function derivePdas(programId: string): { config: string; stats: string } {
  const pid = new PublicKey(programId);
  const [config] = PublicKey.findProgramAddressSync([Buffer.from('config')], pid);
  const [stats] = PublicKey.findProgramAddressSync([Buffer.from('stats')], pid);
  return { config: config.toBase58(), stats: stats.toBase58() };
}

export async function verifyNetwork(net: NetworkInfo): Promise<GuardResult> {
  // 该网络还没部署合约（主网待发射）：无地址可验，发射入口本来就被空 programId 拦住。
  if (!net.programId) return { state: 'undeployed', detail: '' };

  let derived: { config: string; stats: string };
  try {
    derived = derivePdas(net.programId);
  } catch {
    return { state: 'tampered', detail: `PROGRAM_ID 不是合法公钥 / invalid PROGRAM_ID: ${net.programId}` };
  }

  // env 里的 statsPda 必须等于现场推导值；被改单个地址在这里自曝。
  if (net.statsPda && net.statsPda !== derived.stats) {
    return {
      state: 'tampered',
      detail: `stats PDA 不匹配 / mismatch: env=${net.statsPda} derived=${derived.stats}`,
    };
  }

  // 链上回读：config PDA 必须存在且 owner 是该程序（防止 RPC 指向假链/假账户）。
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const rpcUrl = net.id === 'devnet' && typeof window !== 'undefined' ? `${window.location.origin}/api/rpc` : net.rpc;
      const conn = new Connection(rpcUrl, { commitment: 'confirmed' });
      const info = await conn.getAccountInfo(new PublicKey(derived.config));
      if (!info) {
        return { state: 'tampered', detail: `链上不存在 config PDA / config PDA missing on-chain: ${derived.config}` };
      }
      if (info.owner.toBase58() !== net.programId) {
        return { state: 'tampered', detail: `config owner 不匹配 / owner mismatch: ${info.owner.toBase58()}` };
      }
      return { state: 'ok', detail: derived.config };
    } catch {
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1500));
    }
  }
  // RPC 暂时不可达：不是篡改证据，交易本身也会失败；不拦交互但提示。
  return { state: 'unreachable', detail: 'RPC 暂不可达，地址校验未完成 / RPC unreachable, verification pending' };
}