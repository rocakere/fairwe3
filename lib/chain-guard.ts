import { Connection, PublicKey } from '@solana/web3.js';
import { rpcEndpointFor, type NetworkInfo } from '@/lib/networks';

export type GuardState = 'checking' | 'ok' | 'tampered' | 'unreachable' | 'undeployed';

export type GuardResult = { state: GuardState; detail: string };

const GENESIS = (netId: string): string => {
  if (netId === 'mainnet') {
    return process.env.NEXT_PUBLIC_GENESIS_MAINNET || '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d';
  }
  if (netId === 'devnet') {
    return process.env.NEXT_PUBLIC_GENESIS_DEVNET || 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
  }
  return process.env.NEXT_PUBLIC_GENESIS_LOCALNET || '';
};

export function derivePdas(programId: string): { config: string } {
  const pid = new PublicKey(programId);
  const [config] = PublicKey.findProgramAddressSync([Buffer.from('config')], pid);
  return { config: config.toBase58() };
}

export async function verifyNetwork(net: NetworkInfo): Promise<GuardResult> {
  if (!net.programId) return { state: 'undeployed', detail: '' };

  let derived: { config: string };
  try {
    derived = derivePdas(net.programId);
  } catch {
    return { state: 'tampered', detail: `PROGRAM_ID 不是合法公钥 / invalid PROGRAM_ID: ${net.programId}` };
  }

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
      lastErr = (e as Error)?.message || String(e);
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1500));
    }
  }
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